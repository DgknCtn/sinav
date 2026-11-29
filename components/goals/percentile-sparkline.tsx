/**
 * Son sıralı denemelerin yüzdelik dilimi (küçük = iyi). Y ekseni ters çevrilir;
 * yukarı giden çizgi iyileşme demektir.
 */
export function PercentileSparkline({ points, label }: { points: { date: string; value: number }[]; label: string }) {
  if (points.length < 2) return null;
  const w = 120;
  const h = 36;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const xy = points.map((p, i) => [4 + (i * (w - 8)) / (points.length - 1), 4 + ((p.value - min) / span) * (h - 8)] as const);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="shrink-0">
      <polyline points={xy.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {xy.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === xy.length - 1 ? 3.5 : 2.5} fill="var(--chart-1)" stroke="var(--card)" strokeWidth={1.5} />
      ))}
    </svg>
  );
}
