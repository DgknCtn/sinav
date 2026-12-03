import { round2 } from "@/lib/domain/numbers";

export type TopicFact = {
  exam_id: string;
  exam_date: string;
  exam_name: string;
  exam_type: "TYT" | "AYT";
  subject_code: string;
  topic_id: string | null;
  outcome: "correct" | "wrong" | "blank";
};

export type TopicCell = { questions: number; correct: number; wrong: number; blank: number };

export type TopicRowStats = {
  topic_id: string;
  name: string;
  subject_code: string;
  questions: number;
  correct: number;
  wrong: number;
  blank: number;
  accuracy: number;
  exams: number;
  lastSeen: string;
  /** exam_id → o sınavdaki sonuç */
  byExam: Record<string, TopicCell>;
};

/** Konu × sınav tablosu (yalnızca gerçek soru verisi olan konular). */
export function topicTable(facts: TopicFact[], names: Map<string, { name: string; subject_code: string }>) {
  const exams = new Map<string, { id: string; date: string; name: string }>();
  const rows = new Map<string, TopicRowStats>();

  for (const f of facts) {
    if (!f.topic_id) continue;
    exams.set(f.exam_id, { id: f.exam_id, date: f.exam_date, name: f.exam_name });
    const meta = names.get(f.topic_id);
    const row =
      rows.get(f.topic_id) ??
      ({
        topic_id: f.topic_id,
        name: meta?.name ?? "Konu",
        subject_code: meta?.subject_code ?? f.subject_code,
        questions: 0,
        correct: 0,
        wrong: 0,
        blank: 0,
        accuracy: 0,
        exams: 0,
        lastSeen: f.exam_date,
        byExam: {},
      } satisfies TopicRowStats);
    row.questions++;
    if (f.outcome === "correct") row.correct++;
    else if (f.outcome === "wrong") row.wrong++;
    else row.blank++;
    if (f.exam_date > row.lastSeen) row.lastSeen = f.exam_date;
    const cell = (row.byExam[f.exam_id] ??= { questions: 0, correct: 0, wrong: 0, blank: 0 });
    cell.questions++;
    if (f.outcome === "correct") cell.correct++;
    else if (f.outcome === "wrong") cell.wrong++;
    else cell.blank++;
    rows.set(f.topic_id, row);
  }

  for (const r of rows.values()) {
    r.accuracy = round2((r.correct / r.questions) * 100);
    r.exams = Object.keys(r.byExam).length;
  }

  return {
    exams: [...exams.values()].sort((a, b) => a.date.localeCompare(b.date)),
    rows: [...rows.values()].sort((a, b) => a.accuracy - b.accuracy || b.questions - a.questions),
  };
}

/** Isı ölçeği adım sayısı (globals.css: --heat-0 … --heat-4). */
export const HEAT_STEPS = 5;

/** Kaçırma oranı: yanlış + boş, sorulara oranla (0–1). */
export function missRate(c: { questions: number; wrong: number; blank: number }): number {
  return c.questions ? (c.wrong + c.blank) / c.questions : 0;
}

/** 0–1 kaçırma oranını eşit genişlikli 5 adımdan birine yerleştirir (%0–19 → 0 … %80–100 → 4). */
export function heatStep(rate: number): number {
  return Math.min(HEAT_STEPS - 1, Math.max(0, Math.floor(rate * HEAT_STEPS)));
}

/**
 * Isı haritası için konuları derse göre gruplar. Dersler verilen sırada (müfredat sırası),
 * konular en çok kaçırılandan aza; boş dersler atlanır.
 */
export function heatmapGroups(rows: TopicRowStats[], subjectOrder: string[]) {
  const bySubject = new Map<string, TopicRowStats[]>();
  for (const r of rows) bySubject.set(r.subject_code, [...(bySubject.get(r.subject_code) ?? []), r]);
  const rank = (code: string) => {
    const i = subjectOrder.indexOf(code);
    return i === -1 ? subjectOrder.length : i;
  };
  return [...bySubject.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([subject_code, list]) => ({
      subject_code,
      topics: list
        .map((r) => ({ ...r, missRate: missRate(r), step: heatStep(missRate(r)) }))
        .sort((a, b) => b.missRate - a.missRate || b.questions - a.questions),
    }));
}
