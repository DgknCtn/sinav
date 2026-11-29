import type { ExamRow, GoalRow } from "@/lib/data/types";
import { percentile } from "./series";

export type GoalProgress = {
  /** Hedefle ilişkili sınav türü (TYT puanı → TYT, SAY/EA/SÖZ/DİL → AYT) */
  examType: "TYT" | "AYT";
  latest: {
    examId: string;
    examName: string;
    date: string;
    rank: number | null;
    participants: number | null;
    percentile: number | null;
    osymYear: string | null;
    osymRank: number | null;
    /** ÖSYM eşdeğeri son denemede yoksa, bu değerin alındığı daha eski deneme */
    osymFrom: { examId: string; examName: string; date: string } | null;
  } | null;
  /** Hedefe mesafe: yalnızca ÖSYM eşdeğer sıralaması varsa hesaplanır (aynı ölçek). */
  distance: number | null;
  /** Son 3 sıralı sınavın yüzdelikleri (eskiden yeniye) */
  recentPercentiles: { date: string; value: number }[];
  trend: "improving" | "declining" | "flat" | null;
  note: string;
};

type ScoreDetail = { score_type: string; rank_general: number | null; osym_equivalent_ranks?: Record<string, number | null> };

function rowFor(exam: ExamRow, scoreType: string | null) {
  const details = Array.isArray(exam.score_details) ? (exam.score_details as ScoreDetail[]) : [];
  const d = scoreType ? details.find((x) => x.score_type === scoreType) : undefined;
  if (d) return { rank: d.rank_general, osym: d.osym_equivalent_ranks ?? null };
  if (!scoreType || exam.score_type === scoreType || exam.exam_type === "TYT") {
    return { rank: exam.rank_general, osym: exam.osym_equivalent_ranks };
  }
  return { rank: null, osym: null };
}

export function goalProgress(goal: Pick<GoalRow, "score_type" | "target_rank">, exams: ExamRow[]): GoalProgress {
  const examType = !goal.score_type || goal.score_type === "TYT" ? "TYT" : "AYT";
  const ranked = exams
    .filter((e) => e.exam_type === examType)
    .map((e) => ({ e, ...rowFor(e, goal.score_type) }))
    .filter((x) => x.rank != null)
    .sort((a, b) => a.e.exam_date.localeCompare(b.e.exam_date));

  const last = ranked.at(-1);
  if (!last) {
    return {
      examType,
      latest: null,
      distance: null,
      recentPercentiles: [],
      trend: null,
      note: "Bu puan türü için sıralama içeren deneme yok; hedefe mesafe hesaplanmadı.",
    };
  }

  const latestOsym = (x: (typeof ranked)[number]) =>
    Object.entries(x.osym ?? {})
      .filter(([, v]) => v != null)
      .sort(([a], [b]) => b.localeCompare(a))[0] as [string, number] | undefined;
  // Mesafe, ÖSYM eşdeğeri bulunan en güncel denemeden hesaplanır
  const osymSource = [...ranked].reverse().find((x) => latestOsym(x));
  const [osymYear, osymRank] = (osymSource && latestOsym(osymSource)) ?? [null, null];
  const recent = ranked
    .slice(-3)
    .map((x) => ({ date: x.e.exam_date, value: percentile(x.rank, x.e.participants_general) }))
    .filter((x): x is { date: string; value: number } => x.value != null);

  let trend: GoalProgress["trend"] = null;
  if (recent.length >= 2) {
    const diff = recent.at(-1)!.value - recent[0].value;
    trend = Math.abs(diff) < 2 ? "flat" : diff < 0 ? "improving" : "declining";
  }

  return {
    examType,
    latest: {
      examId: last.e.id,
      examName: last.e.exam_name,
      date: last.e.exam_date,
      rank: last.rank,
      participants: last.e.participants_general,
      percentile: percentile(last.rank, last.e.participants_general),
      osymYear,
      osymRank: osymRank ?? null,
      osymFrom:
        osymSource && osymSource !== last
          ? { examId: osymSource.e.id, examName: osymSource.e.exam_name, date: osymSource.e.exam_date }
          : null,
    },
    distance: goal.target_rank != null && osymRank != null ? osymRank - goal.target_rank : null,
    recentPercentiles: recent,
    trend,
    note:
      osymRank != null
        ? osymSource !== last
          ? `Son denemede ÖSYM eşdeğeri yok; mesafe ${osymSource!.e.exam_name} denemesindeki tahmini ÖSYM eşdeğer sıralamasına göre hesaplandı.`
          : "Mesafe, yayının tahmini ÖSYM eşdeğer sıralamasına göre hesaplanır; kesin yerleştirme tahmini değildir."
        : "Deneme sıralaması farklı bir katılımcı grubuna aittir; hedef yerleştirme sıralamasıyla doğrudan karşılaştırılamadığı için mesafe hesaplanmadı.",
  };
}
