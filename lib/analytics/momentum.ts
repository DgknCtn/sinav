import { round2 } from "@/lib/domain/numbers";
import type { ExamType } from "@/lib/domain/subjects";
import type { ExamRow } from "@/lib/data/types";
import { slopePerExam } from "./insights";
import { byDateAsc } from "./series";

export type Step = "up" | "down" | "same";
export type Direction = "up" | "flat" | "down";

export type Momentum = {
  type: ExamType;
  /** Son en fazla 5 denemenin her biri bir öncekine göre (eskiden yeniye) */
  steps: Step[];
  direction: Direction;
  /** Deneme başına ortalama net değişimi (son 5) */
  slope: number | null;
  latest: ExamRow;
  previous: ExamRow | null;
  netChange: number | null;
  /** Pozitif = sıralama iyileşti (sayı küçüldü) */
  rankChange: number | null;
};

/** Yarım netten küçük ortalama değişim "sabit" sayılır; deneme zorlukları arasındaki gürültüdür. */
export const FLAT_THRESHOLD = 0.5;
const WINDOW = 5;

export function momentum(exams: ExamRow[], type: ExamType): Momentum | null {
  const list = exams.filter((e) => e.exam_type === type && e.total_net != null).sort(byDateAsc);
  const latest = list.at(-1);
  if (!latest) return null;
  const previous = list.at(-2) ?? null;

  const recent = list.slice(-(WINDOW + 1));
  const steps: Step[] = recent.slice(1).map((e, i) => {
    const d = e.total_net! - recent[i].total_net!;
    return d > 0 ? "up" : d < 0 ? "down" : "same";
  });
  const slope = slopePerExam(list.slice(-WINDOW).map((e) => e.total_net!));
  const direction: Direction = slope == null || Math.abs(slope) < FLAT_THRESHOLD ? "flat" : slope > 0 ? "up" : "down";

  // Sıralama yalnızca ikisinde de varsa karşılaştırılır
  const rankChange = previous?.rank_general != null && latest.rank_general != null ? previous.rank_general - latest.rank_general : null;

  return {
    type,
    steps,
    direction,
    slope: slope == null ? null : round2(slope),
    latest,
    previous,
    netChange: previous ? round2(latest.total_net! - previous.total_net!) : null,
    rankChange,
  };
}

export const DIRECTION_LABEL: Record<Direction, string> = {
  up: "yükseliyor",
  flat: "sabit",
  down: "düşüyor",
};
