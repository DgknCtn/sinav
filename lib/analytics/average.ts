import { formatNet, formatSigned, round2 } from "@/lib/domain/numbers";
import { subjectsFor, type ExamType } from "@/lib/domain/subjects";
import { byDateAsc, subjectResult, type ExamWithSubjects } from "./series";

/**
 * Deneme ortalamasıyla karşılaştırma. Ortalama, karnedeki "ORT" sütunudur: Edesis bunu
 * "sınav ortalaması" olarak adlandırır (o denemeye girenlerin ortalaması); kurum mu genel mi
 * olduğu karnede belirtilmez. Özet kayıtlarda (geçmiş tablosu) ortalama yoktur.
 */
export const AVERAGE_WINDOW = 5;

export type AveragePoint = { examId: string; date: string; name: string; net: number; avg: number; diff: number };

/** Denemenin toplam ortalaması: test gruplarının ortalamaları toplamı (karnedeki TOPLAM ORT ile aynı). */
export function examAverage(e: ExamWithSubjects): number | null {
  const groups = e.subjects.filter((s) => s.is_group_total);
  if (!groups.length || groups.some((g) => g.reference_avg == null)) return null;
  return round2(groups.reduce((sum, g) => sum + g.reference_avg!, 0));
}

const mean = (xs: number[]) => (xs.length ? round2(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

export type AverageComparison = {
  points: AveragePoint[];
  latest: AveragePoint;
  /** Son AVERAGE_WINDOW denemede ortalama fark */
  meanDiff: number;
  window: number;
  aboveCount: number;
  /** Ders ders son penceredeki ortalama fark (en büyük farktan küçüğe) */
  subjects: { code: string; name: string; shortName: string; parent: string | null; meanDiff: number; latestDiff: number | null; exams: number }[];
};

export function averageComparison(exams: ExamWithSubjects[], type: ExamType, window = AVERAGE_WINDOW): AverageComparison | null {
  const points: AveragePoint[] = exams
    .filter((e) => e.exam_type === type && e.source_kind !== "history_table" && e.total_net != null)
    .sort(byDateAsc)
    .flatMap((e) => {
      const avg = examAverage(e);
      return avg == null ? [] : [{ examId: e.id, date: e.exam_date, name: e.exam_name, net: e.total_net!, avg, diff: round2(e.total_net! - avg) }];
    });
  if (!points.length) return null;
  const recent = points.slice(-window);
  const recentIds = new Set(recent.map((p) => p.examId));
  const recentExams = exams.filter((e) => recentIds.has(e.id)).sort(byDateAsc);
  const latestExam = recentExams.at(-1)!;

  const subjects = subjectsFor(type)
    .map((def) => {
      const diffs = recentExams.flatMap((e) => {
        const r = subjectResult(e, def.code);
        return r?.net != null && r.reference_avg != null ? [r.net - r.reference_avg] : [];
      });
      const last = subjectResult(latestExam, def.code);
      return {
        code: def.code,
        name: def.name,
        shortName: def.shortName,
        parent: def.parent,
        meanDiff: mean(diffs),
        latestDiff: last?.net != null && last.reference_avg != null ? round2(last.net - last.reference_avg) : null,
        exams: diffs.length,
      };
    })
    .filter((s): s is AverageComparison["subjects"][number] => s.meanDiff != null)
    .sort((a, b) => b.meanDiff - a.meanDiff);

  return {
    points,
    latest: points.at(-1)!,
    meanDiff: mean(recent.map((p) => p.diff))!,
    window: recent.length,
    aboveCount: recent.filter((p) => p.diff > 0).length,
    subjects,
  };
}

/** "Son 5 denemenin 4'ünde ortalamanın üstünde; ortalama fark +5,20 net." */
export function averageSentence(c: AverageComparison): string {
  if (c.window === 1) {
    const amount = formatNet(Math.abs(c.meanDiff));
    return `Son denemede deneme ortalamasının ${amount} net ${c.meanDiff >= 0 ? "üstünde" : "altında"}.`;
  }
  return `Son ${c.window} denemenin ${c.aboveCount}'${apostrophe(c.aboveCount)} ortalamanın üstünde; ortalama fark ${formatSigned(c.meanDiff)} net.`;
}

/** Sayıya gelen bulunma eki: 1'inde, 2'sinde, 3'ünde, 4'ünde, 5'inde, 0'ında … */
function apostrophe(n: number): string {
  const map: Record<number, string> = { 0: "ında", 1: "inde", 2: "sinde", 3: "ünde", 4: "ünde", 5: "inde", 6: "sında", 7: "sinde", 8: "inde", 9: "unda" };
  return map[n % 10];
}
