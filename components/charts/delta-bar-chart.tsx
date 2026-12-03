"use client";

import { Bar, BarChart, Cell, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useIsCompact } from "@/hooks/use-media-query";
import { formatSigned } from "@/lib/domain/numbers";
import { ChartTable } from "./chart-table";

export type DeltaDatum = { name: string; delta: number };

const AXIS = { fontSize: 11, fill: "var(--muted-foreground)" };

/**
 * Değer etiketi: artıda çubuğun ucunda, eksi değerde sıfır çizgisinin sağında. Eksi etiketi çubuğun
 * sol ucuna yazılırsa ders adlarının üstüne biner.
 */
function DeltaLabel(props: unknown) {
  const { x, y, width, height, value } = props as { x?: number | string; y?: number | string; width?: number | string; height?: number | string; value?: number | string };
  if (x == null || y == null || width == null || height == null || value == null) return null;
  const [bx, by, bw, bh, v] = [Number(x), Number(y), Number(width), Number(height), Number(value)];
  const zeroOrEnd = Math.max(bx, bx + bw);
  return (
    <text x={zeroOrEnd + 4} y={by + bh / 2} dominantBaseline="central" fontSize={11} fill="var(--foreground)">
      {formatSigned(v)}
    </text>
  );
}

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
              <LabelList dataKey="delta" content={DeltaLabel} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable caption={caption} columns={["Ders", "", "Fark"]} rows={data.map((d) => [d.name, "", formatSigned(d.delta)])} />
    </figure>
  );
}
