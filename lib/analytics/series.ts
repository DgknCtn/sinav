import { round2 } from "@/lib/domain/numbers";
import { childrenOf, SUBJECT_BY_CODE, subjectsFor, topLevelSubjects, type ExamType } from "@/lib/domain/subjects";
import type { ExamRow, SubjectResultRow } from "@/lib/data/types";

export type ExamWithSubjects = ExamRow & { subjects: SubjectResultRow[] };

export type ExamFilters = {
  type?: ExamType | null;
  from?: string | null;
  to?: string | null;
  /** Son N sınav (tür bazında uygulanır) */
  last?: number | null;
};

/** Tarihe göre artan sıralama; aynı gün için oluşturulma zamanı. */
export function byDateAsc<T extends Pick<ExamRow, "exam_date" | "created_at">>(a: T, b: T) {
  return a.exam_date.localeCompare(b.exam_date) || a.created_at.localeCompare(b.created_at);
}

export function applyFilters<T extends ExamRow>(exams: T[], f: ExamFilters): T[] {
  let out = exams.filter(
    (e) => (!f.type || e.exam_type === f.type) && (!f.from || e.exam_date >= f.from) && (!f.to || e.exam_date <= f.to),
  );
  if (f.last && f.last > 0) {
    const keep = new Set<string>();
    for (const t of ["TYT", "AYT"] as const) {
      out
        .filter((e) => e.exam_type === t)
        .sort(byDateAsc)
        .slice(-f.last)
        .forEach((e) => keep.add(e.id));
    }
    out = out.filter((e) => keep.has(e.id));
  }
  return out.sort(byDateAsc);
}

/**
 * Önceki karşılaştırılabilir sınav: aynı tür, daha önce yapılmış ve
 * istenen alanı dolu olan en yakın sınav.
 */
export function previousComparable<T extends ExamRow>(
  exams: T[],
  exam: T,
  has: (e: T) => boolean = (e) => e.total_net != null,
): T | null {
  const earlier = exams
    .filter((e) => e.id !== exam.id && e.exam_type === exam.exam_type && byDateAsc(e, exam) < 0 && has(e))
    .sort(byDateAsc);
  return earlier.at(-1) ?? null;
}

export type TypeOverview = {
  type: ExamType;
  count: number;
  latest: ExamRow | null;
  best: ExamRow | null;
  /** Son 3 sınavın ortalaması — tek bir rekor sınav tipik performans sayılmaz */
  recentAverage: number | null;
  recentCount: number;
  deltaFromPrevious: number | null;
  previous: ExamRow | null;
  latestRanked: ExamRow | null;
};

export const RECENT_WINDOW = 3;

export function typeOverview(exams: ExamRow[], type: ExamType): TypeOverview {
  const list = exams.filter((e) => e.exam_type === type && e.total_net != null).sort(byDateAsc);
  const latest = list.at(-1) ?? null;
  const best = list.reduce<ExamRow | null>((m, e) => (!m || (e.total_net ?? -Infinity) > (m.total_net ?? -Infinity) ? e : m), null);
  const recent = list.slice(-RECENT_WINDOW);
  const recentAverage = recent.length ? round2(recent.reduce((s, e) => s + (e.total_net ?? 0), 0) / recent.length) : null;
  const previous = latest ? previousComparable(list, latest) : null;
  const ranked = list.filter((e) => e.rank_general != null);
  return {
    type,
    count: exams.filter((e) => e.exam_type === type).length,
    latest,
    best,
    recentAverage,
    recentCount: recent.length,
    deltaFromPrevious: latest && previous ? round2((latest.total_net ?? 0) - (previous.total_net ?? 0)) : null,
    previous,
    latestRanked: ranked.at(-1) ?? null,
  };
}

/** Sıralamanın katılımcıya göre yüzdeliği (küçük = daha iyi). */
export function percentile(rank: number | null, participants: number | null): number | null {
  if (rank == null || participants == null || participants <= 0) return null;
  return round2((rank / participants) * 100);
}

export type SubjectPoint = {
  examId: string;
  date: string;
  name: string;
  net: number | null;
  correct: number | null;
  incorrect: number | null;
  blank: number | null;
  referenceAvg: number | null;
  partial: boolean;
};

export type SubjectStats = {
  code: string;
  name: string;
  parent: string | null;
  points: SubjectPoint[];
  latest: number | null;
  best: number | null;
  average: number | null;
  delta: number | null;
  questionCount: number;
};

export function subjectResult(exam: ExamWithSubjects, code: string) {
  return exam.subjects.find((s) => s.subject_code === code) ?? null;
}

/** Ders bazlı istatistikler (yalnızca aynı türdeki sınavlar arasında). */
export function subjectStats(exams: ExamWithSubjects[], type: ExamType, codes?: string[]): SubjectStats[] {
  const list = exams.filter((e) => e.exam_type === type).sort(byDateAsc);
  const defs = subjectsFor(type).filter((s) => !codes || codes.includes(s.code));
  return defs.map((def) => {
    const points: SubjectPoint[] = list.map((e) => {
      const r = subjectResult(e, def.code);
      return {
        examId: e.id,
        date: e.exam_date,
        name: e.exam_name,
        net: r?.net ?? null,
        correct: r?.correct_count ?? null,
        incorrect: r?.incorrect_count ?? null,
        blank: r?.blank_count ?? null,
        referenceAvg: r?.reference_avg ?? null,
        partial: e.source_kind === "history_table",
      };
    });
    const withNet = points.filter((p) => p.net != null);
    const latest = withNet.at(-1)?.net ?? null;
    const prev = withNet.at(-2)?.net ?? null;
    return {
      code: def.code,
      name: def.name,
      parent: def.parent,
      points,
      latest,
      best: withNet.length ? Math.max(...withNet.map((p) => p.net!)) : null,
      average: withNet.length ? round2(withNet.reduce((s, p) => s + p.net!, 0) / withNet.length) : null,
      delta: latest != null && prev != null ? round2(latest - prev) : null,
      questionCount: def.questionCount,
    };
  });
}

export type TrendPoint = { examId: string; date: string; name: string; partial: boolean } & Record<string, number | string | boolean | null>;

/** Toplam net + üst düzey test netleri, grafik için düzleştirilmiş. */
export function trendSeries(exams: ExamWithSubjects[], type: ExamType): TrendPoint[] {
  const tops = topLevelSubjects(type);
  return exams
    .filter((e) => e.exam_type === type && e.total_net != null)
    .sort(byDateAsc)
    .map((e) => {
      const p: TrendPoint = { examId: e.id, date: e.exam_date, name: e.exam_name, partial: e.source_kind === "history_table", total: e.total_net };
      for (const t of tops) p[t.code] = subjectResult(e, t.code)?.net ?? null;
      return p;
    });
}

/** Güçlü / zayıf alanlar: son sınavların ortalama başarı oranı (net / soru). */
export function strengths(exams: ExamWithSubjects[], type: ExamType) {
  const stats = subjectStats(exams.filter((e) => e.exam_type === type).sort(byDateAsc).slice(-RECENT_WINDOW), type)
    .filter((s) => childrenOf(s.code).length === 0 && s.average != null && s.questionCount > 0)
    .map((s) => ({ ...s, ratio: round2((s.average! / s.questionCount) * 100) }))
    .sort((a, b) => b.ratio - a.ratio);
  // Az dersli türlerde (ör. yalnızca SAY testleri) aynı ders iki listede birden görünmez
  const strongN = Math.min(3, Math.ceil(stats.length / 2));
  const weakN = Math.min(3, stats.length - strongN);
  return { strong: stats.slice(0, strongN), weak: stats.slice(stats.length - weakN).reverse() };
}

// ---------------------------------------------------------------------------
// İki sınav karşılaştırması
// ---------------------------------------------------------------------------
export type Comparison =
  | { comparable: false; reason: string }
  | {
      comparable: true;
      totalDelta: number | null;
      rows: { code: string; name: string; isGroup: boolean; a: number | null; b: number | null; delta: number | null }[];
      rank: {
        a: number | null;
        b: number | null;
        aPct: number | null;
        bPct: number | null;
        sameParticipants: boolean;
      };
      notes: string[];
    };

export function compareExams(a: ExamWithSubjects, b: ExamWithSubjects): Comparison {
  if (a.id === b.id) return { comparable: false, reason: "Aynı sınav iki kez seçildi." };
  if (a.exam_type !== b.exam_type) {
    return {
      comparable: false,
      reason: `${a.exam_type} ve ${b.exam_type} farklı sınav türleridir; ders yapıları ve puanlamaları farklı olduğu için doğrudan karşılaştırılamaz.`,
    };
  }
  const [older, newer] = byDateAsc(a, b) <= 0 ? [a, b] : [b, a];
  const notes: string[] = [];
  const rows = subjectsFor(a.exam_type)
    .map((def) => {
      const x = subjectResult(older, def.code)?.net ?? null;
      const y = subjectResult(newer, def.code)?.net ?? null;
      return {
        code: def.code,
        name: def.name,
        isGroup: def.parent === null,
        a: x,
        b: y,
        delta: x != null && y != null ? round2(y - x) : null,
      };
    })
    .filter((r) => r.a != null || r.b != null);

  const missing = rows.filter((r) => (r.a == null) !== (r.b == null));
  if (missing.length) {
    notes.push(`${missing.map((r) => r.name).join(", ")} yalnızca bir sınavda mevcut; bu satırlar için fark hesaplanmadı.`);
  }
  // Soru sayısı farklıysa ders bileşimi farklıdır
  const qDiff = subjectsFor(a.exam_type).filter((def) => {
    const qa = subjectResult(older, def.code)?.question_count;
    const qb = subjectResult(newer, def.code)?.question_count;
    return qa != null && qb != null && qa !== qb;
  });
  if (qDiff.length) notes.push(`${qDiff.map((d) => d.name).join(", ")} için soru sayıları farklı; netler dikkatle yorumlanmalı.`);

  const aPct = percentile(older.rank_general, older.participants_general);
  const bPct = percentile(newer.rank_general, newer.participants_general);
  const sameParticipants = older.participants_general != null && older.participants_general === newer.participants_general;
  if (older.rank_general != null && newer.rank_general != null && !sameParticipants) {
    notes.push("Katılımcı sayıları farklı olduğundan sıralamalar bire bir karşılaştırılamaz; yüzdelik dilim daha anlamlıdır.");
  }
  if (older.source_kind === "history_table" || newer.source_kind === "history_table") {
    notes.push("Özet kayıtlarda doğru/yanlış/boş bilgisi bulunmadığından yalnızca netler karşılaştırılır.");
  }

  return {
    comparable: true,
    totalDelta: older.total_net != null && newer.total_net != null ? round2(newer.total_net - older.total_net) : null,
    rows,
    rank: { a: older.rank_general, b: newer.rank_general, aPct, bPct, sameParticipants },
    notes,
  };
}

export function isLeaf(code: string) {
  return childrenOf(code).length === 0 && SUBJECT_BY_CODE.has(code);
}
