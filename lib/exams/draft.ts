import type { ExamWithSubjects } from "@/lib/analytics/series";
import { subjectsFor } from "@/lib/domain/subjects";
import { emptyDraft, type ExamDraft } from "@/lib/parser/types";

/** Kayıtlı sınavı düzenleme formu için taslak biçimine çevirir. */
export function examToDraft(exam: ExamWithSubjects): ExamDraft {
  const d = emptyDraft();
  const order = new Map(subjectsFor(exam.exam_type).map((s, i) => [s.code, i]));
  d.exam = {
    exam_type: exam.exam_type,
    exam_name: exam.exam_name,
    exam_date: exam.exam_date,
    booklet: exam.booklet,
    question_count: exam.question_count,
    correct_count: exam.correct_count,
    incorrect_count: exam.incorrect_count,
    blank_count: exam.blank_count,
    total_net: exam.total_net,
    score: exam.score,
    score_type: exam.score_type,
    score_coefficient_note: exam.score_coefficient_note,
    rank_general: exam.rank_general,
    rank_institution: exam.rank_institution,
    rank_branch: exam.rank_branch,
    rank_class: exam.rank_class,
    participants_general: exam.participants_general,
    participants_institution: exam.participants_institution,
    participants_branch: exam.participants_branch,
    participants_class: exam.participants_class,
    osym_equivalent_ranks: exam.osym_equivalent_ranks,
  };
  d.subjects = [...exam.subjects]
    .sort((a, b) => (order.get(a.subject_code) ?? 99) - (order.get(b.subject_code) ?? 99))
    .map((s) => ({
      subject_code: s.subject_code,
      parent_subject_code: s.parent_subject_code,
      is_group_total: s.is_group_total,
      source_subject_name: s.source_subject_name,
      question_count: s.question_count,
      correct_count: s.correct_count,
      incorrect_count: s.incorrect_count,
      blank_count: s.blank_count,
      net: s.net,
      computed_net: s.computed_net,
      reference_avg: s.reference_avg,
    }));
  return d;
}
