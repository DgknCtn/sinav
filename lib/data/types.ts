import type { ExamType } from "@/lib/domain/subjects";

export type SourceKind = "pdf" | "history_table" | "manual";

export type ExamRow = {
  id: string;
  student_profile_id: string;
  exam_type: ExamType;
  exam_name: string;
  exam_name_normalized: string;
  exam_date: string;
  booklet: string | null;
  question_count: number | null;
  correct_count: number | null;
  incorrect_count: number | null;
  blank_count: number | null;
  total_net: number | null;
  score: number | null;
  score_type: string | null;
  score_coefficient_note: string | null;
  score_details: unknown;
  rank_general: number | null;
  rank_institution: number | null;
  rank_branch: number | null;
  rank_class: number | null;
  participants_general: number | null;
  participants_institution: number | null;
  participants_branch: number | null;
  participants_class: number | null;
  osym_equivalent_ranks: Record<string, number | null> | null;
  source_kind: SourceKind;
  import_status: "draft" | "verified" | "error";
  created_at: string;
  updated_at: string;
};

export type SubjectResultRow = {
  id: string;
  exam_id: string;
  subject_code: string;
  parent_subject_code: string | null;
  is_group_total: boolean;
  source_subject_name: string | null;
  question_count: number | null;
  correct_count: number | null;
  incorrect_count: number | null;
  blank_count: number | null;
  net: number | null;
  computed_net: number | null;
  reference_avg: number | null;
};

export type QuestionResultRow = {
  id: string;
  exam_id: string;
  subject_code: string;
  question_no: number;
  topic_id: string | null;
  source_topic_label: string | null;
  correct_answer: string | null;
  student_answer: string | null;
  outcome: "correct" | "wrong" | "blank";
};

export type TopicRow = {
  id: string;
  student_profile_id: string;
  subject_code: string;
  name: string;
  aliases: string[];
};

export type GoalRow = {
  id: string;
  student_profile_id: string;
  university_name: string;
  program_name: string;
  score_type: string | null;
  target_rank: number | null;
  exam_year: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type RecommendationRow = {
  id: string;
  student_profile_id: string;
  subject_code: string;
  topic_id: string | null;
  recommendation_type: "review" | "practice" | "analysis";
  reason: string;
  priority: number;
  status: "pending" | "completed" | "postponed";
  status_set_by_user: boolean;
  created_at: string;
  updated_at: string;
};

export type RevisionRow = {
  id: string;
  exam_id: string;
  change_kind: string;
  changed_fields: Record<string, { from: unknown; to: unknown }>;
  reason: string | null;
  created_at: string;
};

/** Postgres numeric değerleri JSON'da string gelebilir; sayıya çevirir. */
export function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

const NUMERIC_EXAM_FIELDS = ["total_net", "score"] as const;
const NUMERIC_SUBJECT_FIELDS = ["net", "computed_net", "reference_avg"] as const;

export function normalizeExam<T extends Partial<ExamRow>>(row: T): T {
  const out: Record<string, unknown> = { ...row };
  for (const k of NUMERIC_EXAM_FIELDS) if (k in out) out[k] = num(out[k]);
  return out as T;
}

export function normalizeSubject<T extends Partial<SubjectResultRow>>(row: T): T {
  const out: Record<string, unknown> = { ...row };
  for (const k of NUMERIC_SUBJECT_FIELDS) if (k in out) out[k] = num(out[k]);
  return out as T;
}
