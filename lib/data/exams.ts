import "server-only";
import type { ExamWithSubjects } from "@/lib/analytics/series";
import { normalizeExam, normalizeSubject, type ExamRow, type QuestionResultRow, type RevisionRow, type SubjectResultRow } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Supabase = any;

const EXAM_COLUMNS =
  "id, student_profile_id, exam_type, exam_name, exam_name_normalized, exam_date, booklet, question_count, correct_count, incorrect_count, blank_count, total_net, score, score_type, score_coefficient_note, score_details, rank_general, rank_institution, rank_branch, rank_class, participants_general, participants_institution, participants_branch, participants_class, osym_equivalent_ranks, source_kind, import_status, created_at, updated_at";

const SUBJECT_COLUMNS =
  "id, exam_id, subject_code, parent_subject_code, is_group_total, source_subject_name, question_count, correct_count, incorrect_count, blank_count, net, computed_net, reference_avg";

/** Profilin doğrulanmış tüm sınavları, ders sonuçlarıyla birlikte (tarih artan). */
export async function loadExamsWithSubjects(supabase: Supabase, profileId: string): Promise<ExamWithSubjects[]> {
  const { data, error } = await supabase
    .from("exams")
    .select(`${EXAM_COLUMNS}, exam_subject_results(${SUBJECT_COLUMNS})`)
    .eq("student_profile_id", profileId)
    .eq("import_status", "verified")
    .order("exam_date", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error("Sınavlar okunamadı.");
  return (data ?? []).map((row: ExamRow & { exam_subject_results: SubjectResultRow[] }) => {
    const { exam_subject_results, ...exam } = row;
    return { ...normalizeExam(exam), subjects: (exam_subject_results ?? []).map(normalizeSubject) };
  });
}

export async function loadExamDetail(supabase: Supabase, profileId: string, examId: string) {
  const { data: exam } = await supabase
    .from("exams")
    .select(`${EXAM_COLUMNS}, exam_subject_results(${SUBJECT_COLUMNS})`)
    .eq("id", examId)
    .eq("student_profile_id", profileId)
    .maybeSingle();
  if (!exam) return null;
  const { exam_subject_results, ...rest } = exam as ExamRow & { exam_subject_results: SubjectResultRow[] };

  const [{ data: questions }, { data: documents }, { data: revisions }] = await Promise.all([
    supabase
      .from("exam_question_results")
      .select("id, exam_id, subject_code, question_no, topic_id, source_topic_label, correct_answer, student_answer, outcome, topics(name)")
      .eq("exam_id", examId)
      .order("subject_code")
      .order("question_no"),
    supabase
      .from("uploaded_documents")
      .select("id, original_filename, file_size, uploaded_at")
      .eq("exam_id", examId)
      .order("uploaded_at", { ascending: false }),
    supabase
      .from("exam_revisions")
      .select("id, exam_id, change_kind, changed_fields, reason, created_at")
      .eq("exam_id", examId)
      .order("created_at", { ascending: false }),
  ]);

  return {
    exam: { ...normalizeExam(rest), subjects: (exam_subject_results ?? []).map(normalizeSubject) } as ExamWithSubjects,
    questions: (questions ?? []) as (QuestionResultRow & { topics: { name: string } | null })[],
    documents: (documents ?? []) as { id: string; original_filename: string; file_size: number; uploaded_at: string }[],
    revisions: (revisions ?? []) as RevisionRow[],
  };
}
