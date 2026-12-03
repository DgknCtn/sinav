import { HEAT_STEPS, heatmapGroups, type TopicRowStats } from "@/lib/analytics/topics";
import { subjectName } from "@/lib/domain/subjects";

const LEGEND = ["%0–19", "%20–39", "%40–59", "%60–79", "%80–100"];

/*
 * Değişken adları düz metin yazılır: Tailwind kaynakta adı geçmeyen CSS değişkenlerini
 * derlemeden atar; `var(--heat-${step})` gibi bir şablon tanımların silinmesine yol açar.
 */
const HEAT = [
  { background: "var(--heat-0)", color: "var(--heat-0-fg)" },
  { background: "var(--heat-1)", color: "var(--heat-1-fg)" },
  { background: "var(--heat-2)", color: "var(--heat-2-fg)" },
  { background: "var(--heat-3)", color: "var(--heat-3-fg)" },
  { background: "var(--heat-4)", color: "var(--heat-4-fg)" },
] as const;

export function heatStyle(step: number) {
  return HEAT[Math.min(HEAT.length - 1, Math.max(0, step))];
}

/**
 * Konu haritası: her kare bir konu, renk kaçırma oranı (yanlış + boş). Koyu pembe = en çok
 * kaçırılan. Değer her karede yazılı olduğundan renk tek başına anlam taşımaz; ayrıntılı
 * tablo "Konu performansı"nda.
 */
export function TopicHeatmap({ rows, subjectOrder }: { rows: TopicRowStats[]; subjectOrder: string[] }) {
  const groups = heatmapGroups(rows, subjectOrder);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-hidden>
        <span>Az kaçırılan</span>
        <span className="flex gap-0.5">
          {Array.from({ length: HEAT_STEPS }, (_, i) => (
            <span key={i} className="h-3 w-6 first:rounded-l-sm last:rounded-r-sm" style={heatStyle(i)} title={LEGEND[i]} />
          ))}
        </span>
        <span>Çok kaçırılan</span>
      </div>
      {groups.map((g) => (
        <section key={g.subject_code} aria-labelledby={`heat-${g.subject_code}`} className="space-y-2">
          <h3 id={`heat-${g.subject_code}`} className="text-sm font-semibold">
            {subjectName(g.subject_code)}
          </h3>
          <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
            {g.topics.map((t) => {
              const pct = Math.round(t.missRate * 100);
              return (
                <li
                  key={t.topic_id}
                  className="flex min-h-16 flex-col justify-between gap-1 rounded-md p-2"
                  style={heatStyle(t.step)}
                  title={`${t.name}: ${t.questions} sorudan ${t.wrong} yanlış, ${t.blank} boş`}
                >
                  <span className="line-clamp-2 text-sm leading-tight font-medium">{t.name}</span>
                  <span className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono font-bold tabular-nums">%{pct}</span>
                    <span className="opacity-80 tabular-nums">{t.questions} soru</span>
                  </span>
                  <span className="sr-only">
                    {` kaçırıldı; ${t.wrong} yanlış, ${t.blank} boş.`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
