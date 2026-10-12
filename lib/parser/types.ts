import { z } from "zod";

const int = z.number().int();
const nullableInt = int.nullable();
const nullableNum = z.number().nullable();

export const examTypeSchema = z.enum(["TYT", "AYT"]);
export const outcomeSchema = z.enum(["correct", "wrong", "blank"]);

export const subjectRowSchema = z.object({
  subject_code: z.string().nullable(),
  parent_subject_code: z.string().nullable(),
  is_group_total: z.boolean(),
  source_subject_name: z.string().nullable(),
  question_count: nullableInt,
  correct_count: nullableInt,
  incorrect_count: nullableInt,
  blank_count: nullableInt,
  net: nullableNum,
  computed_net: nullableNum,
  reference_avg: nullableNum,
});

export const questionRowSchema = z.object({
  subject_code: z.string(),
  question_no: int.positive(),
  source_topic_label: z.string().nullable(),
  topic_name: z.string().nullable(),
  correct_answer: z.string().nullable(),
  student_answer: z.string().nullable(),
  outcome: outcomeSchema,
});

export const scoreRowSchema = z.object({
  score_type: z.string(),
  score: nullableNum,
  rank_general: nullableInt,
  rank_institution: nullableInt,
  rank_branch: nullableInt,
  rank_class: nullableInt,
  osym_equivalent_ranks: z.record(z.string(), nullableInt),
});

export const historyRowSchema = z.object({
  row_no: int,
  exam_name: z.string(),
  exam_date: z.string().nullable(),
  total_net: nullableNum,
  rank_general: nullableInt,
  participants_general: nullableInt,
  subject_nets: z.record(z.string(), nullableNum),
  /** Bu satır içe aktarılan sınavın kendisi mi? */
  is_current: z.boolean(),
});

export const examHeaderSchema = z.object({
  exam_type: examTypeSchema.nullable(),
  exam_name: z.string().nullable(),
  exam_date: z.string().nullable(),
  booklet: z.string().nullable(),
  question_count: nullableInt,
  correct_count: nullableInt,
  incorrect_count: nullableInt,
  blank_count: nullableInt,
  total_net: nullableNum,
  score: nullableNum,
  score_type: z.string().nullable(),
  score_coefficient_note: z.string().nullable(),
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
    name: z.string().nullable(),
    number: z.string().nullable(),
    institution: z.string().nullable(),
    class_name: z.string().nullable(),
  }),
  subjects: z.array(subjectRowSchema),
  questions: z.array(questionRowSchema),
  scores: z.array(scoreRowSchema),
  history: z.array(historyRowSchema),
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
  template: "edesis-tyt-v1" | "edesis-generic" | "unknown";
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
