import { computeNet, NET_FORMULA_VERSION } from "@/lib/domain/net";
import { SUBJECT_BY_CODE } from "@/lib/domain/subjects";
import { normalizeName } from "@/lib/domain/text";
import { matchTopic, type KnownTopic } from "@/lib/domain/topics";
import type { ExamDraft, HistoryRow } from "@/lib/parser/types";

export type ConfirmOptions = {
  /** Kısmi kayıt olarak oluşturulacak geçmiş satırlarının row_no değerleri */
  historyRows: number[];
  /** Bu sınavın özet (history_table) kaydı varsa, PDF ile tamamlanacak sınav kimliği */
  upgradeExamId: string | null;
};

export type ConfirmPayload = {
  source_kind: "pdf" | "manual";
  exam: Record<string, unknown>;
  subjects: Record<string, unknown>[];
  questions: Record<string, unknown>[];
  history: Record<string, unknown>[];
  upgrade_exam_id: string | null;
  corrections: Record<string, { from: unknown; to: unknown }> | null;
};

/** Kullanıcının ayrıştırılan değerlerde yaptığı değişiklikler (revizyon kaydı için). */
export function diffDrafts(original: ExamDraft | null, edited: ExamDraft) {
  if (!original) return null;
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const [k, v] of Object.entries(edited.exam)) {
    const before = (original.exam as Record<string, unknown>)[k];
    if (JSON.stringify(before) !== JSON.stringify(v)) out[`exam.${k}`] = { from: before, to: v };
  }
  const key = (r: { subject_code: string | null; source_subject_name: string | null }) =>
    r.subject_code ?? r.source_subject_name ?? "";
  const origRows = new Map(original.subjects.map((r) => [key(r), r]));
  for (const row of edited.subjects) {
    const before = origRows.get(key(row)) ?? null;
    for (const k of ["subject_code", "question_count", "correct_count", "incorrect_count", "blank_count", "net"] as const) {
      const a = before ? before[k] : null;
      if (a !== row[k]) out[`subjects.${key(row)}.${k}`] = { from: a, to: row[k] };
    }
  }
  const origQ = new Map(original.questions.map((q) => [`${q.subject_code}:${q.question_no}`, q]));
  for (const q of edited.questions) {
    const before = origQ.get(`${q.subject_code}:${q.question_no}`);
    if (before && before.outcome !== q.outcome) {
      out[`questions.${q.subject_code}.${q.question_no}.outcome`] = { from: before.outcome, to: q.outcome };
    }
  }
  return Object.keys(out).length ? out : null;
}

export function historySubjects(row: HistoryRow) {
  return Object.entries(row.subject_nets)
    .filter(([code]) => SUBJECT_BY_CODE.has(code))
    .map(([code, net]) => {
      const def = SUBJECT_BY_CODE.get(code)!;
      return {
        subject_code: code,
        parent_subject_code: def.parent,
        is_group_total: def.parent === null,
        source_subject_name: null,
        question_count: def.questionCount,
        correct_count: null,
        incorrect_count: null,
        blank_count: null,
        net,
        computed_net: null,
        net_formula_version: null,
        reference_avg: null,
      };
    });
}

export function buildConfirmPayload(args: {
  draft: ExamDraft;
  original: ExamDraft | null;
  sourceKind: "pdf" | "manual";
  options: ConfirmOptions;
  topics: KnownTopic[];
}): ConfirmPayload {
  const { draft, original, sourceKind, options, topics } = args;
  const ex = draft.exam;

  const scoreDetails = draft.scores.length ? draft.scores : null;

  return {
    source_kind: sourceKind,
    exam: {
      ...ex,
      exam_name: ex.exam_name?.trim(),
      exam_name_normalized: normalizeName(ex.exam_name ?? ""),
      score_details: scoreDetails,
    },
    subjects: draft.subjects
      .filter((s) => s.subject_code)
      .map((s) => ({
        ...s,
        computed_net: computeNet(s.correct_count, s.incorrect_count),
        net_formula_version: NET_FORMULA_VERSION,
      })),
    questions: draft.questions.map((q) => {
      // İptal edilen soru ("İPTAL") bir konuya bağlanmaz
      const label = q.topic_name ?? (normalizeName(q.source_topic_label ?? "") === "iptal" ? null : q.source_topic_label);
      const match = label ? matchTopic(q.subject_code, label, topics) : null;
      return {
        subject_code: q.subject_code,
        question_no: q.question_no,
        topic_id: match?.id ?? null,
        topic_name: match ? null : q.topic_name,
        source_topic_label: q.source_topic_label,
        correct_answer: q.correct_answer,
        student_answer: q.student_answer,
        outcome: q.outcome,
      };
    }),
    history: draft.history
      .filter((h) => !h.is_current && options.historyRows.includes(h.row_no) && h.exam_date)
      .map((h) => ({
        exam_name: h.exam_name,
        exam_name_normalized: normalizeName(h.exam_name),
        exam_date: h.exam_date,
        total_net: h.total_net,
        rank_general: h.rank_general,
        participants_general: h.participants_general,
        subjects: historySubjects(h),
      })),
    upgrade_exam_id: options.upgradeExamId,
    corrections: diffDrafts(original, draft),
  };
}
