import { z } from "zod";

const int = z.number().int();
const nullableInt = int.nullable();
const nullableNum = z.number().nullable();
/** Taslak istemciden gelir; dizi ve metin boyutları sınırlıdır. */
const text = (max: number) => z.string().max(max);

export const examTypeSchema = z.enum(["TYT", "AYT"]);
export const outcomeSchema = z.enum(["correct", "wrong", "blank"]);

export const subjectRowSchema = z.object({
  subject_code: text(40).nullable(),
  parent_subject_code: text(40).nullable(),
  is_group_total: z.boolean(),
  source_subject_name: text(120).nullable(),
  question_count: nullableInt,
  correct_count: nullableInt,
  incorrect_count: nullableInt,
  blank_count: nullableInt,
  net: nullableNum,
  computed_net: nullableNum,
  reference_avg: nullableNum,
});

export const questionRowSchema = z.object({
  subject_code: text(40),
  question_no: int.positive().max(200),
  source_topic_label: text(200).nullable(),
  topic_name: text(200).nullable(),
  correct_answer: text(10).nullable(),
  student_answer: text(10).nullable(),
  outcome: outcomeSchema,
});

export const scoreRowSchema = z.object({
  score_type: text(20),
  score: nullableNum,
  rank_general: nullableInt,
  rank_institution: nullableInt,
  rank_branch: nullableInt,
  rank_class: nullableInt,
  osym_equivalent_ranks: z.record(z.string(), nullableInt),
});

export const historyRowSchema = z.object({
  row_no: int,
  exam_name: text(200),
  exam_date: text(10).nullable(),
  total_net: nullableNum,
  rank_general: nullableInt,
  participants_general: nullableInt,
  subject_nets: z.record(z.string(), nullableNum),
  /** Bu satır içe aktarılan sınavın kendisi mi? */
  is_current: z.boolean(),
});

export const examHeaderSchema = z.object({
  exam_type: examTypeSchema.nullable(),
  exam_name: text(200).nullable(),
  exam_date: z.iso.date().nullable(),
  booklet: text(20).nullable(),
  question_count: nullableInt,
  correct_count: nullableInt,
  incorrect_count: nullableInt,
  blank_count: nullableInt,
  total_net: nullableNum,
  score: nullableNum,
  score_type: text(20).nullable(),
  score_coefficient_note: text(500).nullable(),
  rank_general: nullableInt,
  rank_institution: nullableInt,
  rank_branch: nullableInt,
  rank_class: nullableInt,
  participants_general: nullableInt,
  participants_institution: nullableInt,
  participants_branch: nullableInt,
  participants_class: nullableInt,
  osym_equivalent_ranks: z.record(z.string(), nullableInt).nullable(),
});

export const examDraftSchema = z.object({
  exam: examHeaderSchema,
  /** PDF başlığındaki öğrenci bilgileri — yalnızca doğrulama ekranında gösterilir, sınava yazılmaz. */
  student: z.object({
    name: text(200).nullable(),
    number: text(50).nullable(),
    institution: text(200).nullable(),
    class_name: text(100).nullable(),
  }),
  subjects: z.array(subjectRowSchema).max(60),
  questions: z.array(questionRowSchema).max(400),
  scores: z.array(scoreRowSchema).max(10),
  history: z.array(historyRowSchema).max(30),
});

export type SubjectRow = z.infer<typeof subjectRowSchema>;
export type QuestionRow = z.infer<typeof questionRowSchema>;
export type ScoreRow = z.infer<typeof scoreRowSchema>;
export type HistoryRow = z.infer<typeof historyRowSchema>;
export type ExamHeader = z.infer<typeof examHeaderSchema>;
export type ExamDraft = z.infer<typeof examDraftSchema>;

export type Confidence = "high" | "medium" | "low";

export type ParseResult = {
  parserVersion: string;
  template: "edesis-tyt-v1" | "edesis-tyt-ayt-v1" | "edesis-generic" | "unknown";
  draft: ExamDraft;
  /** Alan yolu → teknik eşleştirme güveni (doğruluk olasılığı değildir). */
  confidence: Record<string, Confidence>;
  warnings: string[];
};

export function emptyDraft(): ExamDraft {
  return {
    exam: {
      exam_type: null,
      exam_name: null,
      exam_date: null,
      booklet: null,
      question_count: null,
      correct_count: null,
      incorrect_count: null,
      blank_count: null,
      total_net: null,
      score: null,
      score_type: null,
      score_coefficient_note: null,
      rank_general: null,
      rank_institution: null,
      rank_branch: null,
      rank_class: null,
      participants_general: null,
      participants_institution: null,
      participants_branch: null,
      participants_class: null,
      osym_equivalent_ranks: null,
    },
    student: { name: null, number: null, institution: null, class_name: null },
    subjects: [],
    questions: [],
    scores: [],
    history: [],
  };
}
