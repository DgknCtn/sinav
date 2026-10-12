import { round2 } from "@/lib/domain/numbers";

export const RECOMMENDATION_RULE_VERSION = "topic-rule-v1";
/** Kural yalnızca son N soru verili denemeye bakar. */
export const WINDOW_EXAMS = 5;
export const MIN_QUESTIONS = 2;
export const THRESHOLD = 0.5;

export type QuestionFact = {
  exam_id: string;
  exam_date: string;
  subject_code: string;
  topic_id: string | null;
  outcome: "correct" | "wrong" | "blank";
};

export type TopicSignal = {
  topic_id: string;
  subject_code: string;
  exams: number;
  questions: number;
  wrong: number;
  blank: number;
  correct: number;
  wrongRate: number;
  blankRate: number;
  missedInLatest: boolean;
  score: number;
  type: "review" | "practice";
  reason: string;
};

/**
 * Açıklanabilir konu önceliği (PRD §8.5):
 *   skor = yanlış oranı × 1,0 + boş oranı × 0,7 + (en son denemede kaçırıldıysa 0,2)
 * En az MIN_QUESTIONS soru ve skor ≥ THRESHOLD olan konular önerilir.
 */
export function computeTopicSignals(facts: QuestionFact[]): TopicSignal[] {
  const withTopic = facts.filter((f) => f.topic_id);
  const examDates = new Map<string, string>();
  for (const f of withTopic) examDates.set(f.exam_id, f.exam_date);
  const windowExams = new Set(
    [...examDates.entries()]
      .sort((a, b) => b[1].localeCompare(a[1]) || b[0].localeCompare(a[0]))
      .slice(0, WINDOW_EXAMS)
      .map(([id]) => id),
  );

  const byTopic = new Map<string, QuestionFact[]>();
  for (const f of withTopic) {
    if (!windowExams.has(f.exam_id)) continue;
    const list = byTopic.get(f.topic_id!) ?? [];
    list.push(f);
    byTopic.set(f.topic_id!, list);
  }

  const signals: TopicSignal[] = [];
  for (const [topicId, list] of byTopic) {
    const questions = list.length;
    if (questions < MIN_QUESTIONS) continue;
    const wrong = list.filter((f) => f.outcome === "wrong").length;
    const blank = list.filter((f) => f.outcome === "blank").length;
    const correct = questions - wrong - blank;
    const exams = new Set(list.map((f) => f.exam_id)).size;
    const latestDate = list.reduce((m, f) => (f.exam_date > m ? f.exam_date : m), "");
    const latest = list.filter((f) => f.exam_date === latestDate);
    const missedInLatest = latest.some((f) => f.outcome !== "correct");
    const wrongRate = wrong / questions;
    const blankRate = blank / questions;
    const score = round2(wrongRate * 1 + blankRate * 0.7 + (missedInLatest ? 0.2 : 0));
    if (score < THRESHOLD) continue;

    const parts = [];
    if (wrong) parts.push(`${wrong} yanlış`);
    if (blank) parts.push(`${blank} boş`);
    const reason =
      `Son ${exams} denemede bu konudaki ${questions} sorunun ${parts.join(" ve ")} ` +
      `(doğruluk %${Math.round((correct / questions) * 100)}).` +
      (missedInLatest ? " En son denemede de kaçırıldı." : "");

    signals.push({
      topic_id: topicId,
      subject_code: list[0].subject_code,
      exams,
      questions,
      wrong,
      blank,
      correct,
      wrongRate,
      blankRate,
      missedInLatest,
      score,
      type: blankRate > wrongRate ? "practice" : "review",
      reason,
    });
  }
  return signals.sort((a, b) => b.score - a.score || b.questions - a.questions);
}

type Supabase = {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

/** Önerileri yeniden hesaplar. Kullanıcının elle değiştirdiği durumlar korunur. */
export async function recomputeRecommendations(supabase: Supabase, profileId: string) {
  const { data: facts, error } = await supabase
    .from("exam_question_results")
    .select("exam_id, subject_code, topic_id, outcome, exams!inner(exam_date, student_profile_id, import_status)")
    .eq("exams.student_profile_id", profileId)
    .eq("exams.import_status", "verified");
  if (error) throw error;

  const signals = computeTopicSignals(
    (facts ?? []).map((f: { exam_id: string; subject_code: string; topic_id: string | null; outcome: QuestionFact["outcome"]; exams: { exam_date: string } }) => ({
      exam_id: f.exam_id,
      exam_date: f.exams.exam_date,
      subject_code: f.subject_code,
      topic_id: f.topic_id,
      outcome: f.outcome,
    })),
  );

  const { data: existing } = await supabase
    .from("study_recommendations")
    .select("id, topic_id, status, status_set_by_user")
    .eq("student_profile_id", profileId);
  const byTopic = new Map<string, { id: string; status: string; status_set_by_user: boolean }>(
    (existing ?? []).filter((r: { topic_id: string | null }) => r.topic_id).map((r: { topic_id: string; id: string; status: string; status_set_by_user: boolean }) => [r.topic_id, r]),
  );

  const keep = new Set<string>();
  for (const s of signals) {
    const prev = byTopic.get(s.topic_id);
    const fields = {
      subject_code: s.subject_code,
      recommendation_type: s.type,
      reason: s.reason,
      priority: s.score,
    };
    if (prev) {
      keep.add(prev.id);
      await supabase.from("study_recommendations").update(fields).eq("id", prev.id);
    } else {
      await supabase
        .from("study_recommendations")
        .insert({ ...fields, student_profile_id: profileId, topic_id: s.topic_id, status: "pending" });
    }
  }

  // Artık kriteri karşılamayan, kullanıcının dokunmadığı bekleyen öneriler kaldırılır
  const stale = (existing ?? [])
    .filter((r: { id: string; status: string; status_set_by_user: boolean }) => !keep.has(r.id) && !r.status_set_by_user && r.status === "pending")
    .map((r: { id: string }) => r.id);
  if (stale.length) await supabase.from("study_recommendations").delete().in("id", stale);

  return signals.length;
}
