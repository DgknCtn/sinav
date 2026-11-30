import { round2 } from "@/lib/domain/numbers";
import { SUBJECT_BY_CODE } from "@/lib/domain/subjects";
import { fetchAllRows } from "@/lib/supabase/paginate";

export const RECOMMENDATION_RULE_VERSION = "topic-rule-v2";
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
  /** Konunun pencere içinde en son kaçırıldığı denemenin tarihi */
  lastMissedDate: string | null;
  score: number;
  type: "review" | "practice";
  reason: string;
};

function examTypeOf(subjectCode: string) {
  return SUBJECT_BY_CODE.get(subjectCode)?.examType ?? subjectCode.split("_")[0];
}

/**
 * Açıklanabilir konu önceliği (PRD §8.5):
 *   skor = yanlış oranı × 1,0 + boş oranı × 0,7 + (en son denemede kaçırıldıysa 0,2)
 * En az MIN_QUESTIONS soru ve skor ≥ THRESHOLD olan konular önerilir.
 * Pencere (son WINDOW_EXAMS deneme) TYT ve AYT için ayrı hesaplanır; aynı hafta sonu
 * girilen iki sınav birbirinin penceresini daraltmaz.
 */
export function computeTopicSignals(facts: QuestionFact[]): TopicSignal[] {
  const withTopic = facts.filter((f) => f.topic_id);

  const examsByType = new Map<string, Map<string, string>>();
  for (const f of withTopic) {
    const t = examTypeOf(f.subject_code);
    const m = examsByType.get(t) ?? new Map<string, string>();
    m.set(f.exam_id, f.exam_date);
    examsByType.set(t, m);
  }
  const windowExams = new Set<string>();
  const latestExamByType = new Map<string, string>();
  for (const [t, m] of examsByType) {
    const ordered = [...m.entries()].sort((a, b) => b[1].localeCompare(a[1]) || b[0].localeCompare(a[0]));
    ordered.slice(0, WINDOW_EXAMS).forEach(([id]) => windowExams.add(id));
    if (ordered[0]) latestExamByType.set(t, ordered[0][0]);
  }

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
    const latestExam = latestExamByType.get(examTypeOf(list[0].subject_code));
    const missedInLatest = list.some((f) => f.exam_id === latestExam && f.outcome !== "correct");
    const lastMissedDate = list
      .filter((f) => f.outcome !== "correct")
      .reduce<string | null>((m, f) => (m == null || f.exam_date > m ? f.exam_date : m), null);
    const wrongRate = wrong / questions;
    const blankRate = blank / questions;
    const score = round2(wrongRate * 1 + blankRate * 0.7 + (missedInLatest ? 0.2 : 0));
    if (score < THRESHOLD) continue;

    const parts = [];
    if (wrong) parts.push(`${wrong} yanlış`);
    if (blank) parts.push(`${blank} boş`);
    // Veliler de okuyacağı için kısa: "Son 5 denemede 25 sorudan 8 yanlış, 9 boş. Son denemede de kaçırıldı."
    const reason =
      `Son ${exams} denemede ${questions} sorudan ${parts.join(", ")}.` + (missedInLatest ? " Son denemede de kaçırıldı." : "");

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
      lastMissedDate,
      score,
      type: blankRate > wrongRate ? "practice" : "review",
      reason,
    });
  }
  return signals.sort((a, b) => b.score - a.score || b.questions - a.questions);
}

export const REOPEN_PREFIX = "Tamamlandı olarak işaretlenmişti; sonraki denemede yine kaçırıldı. ";

type ExistingRecommendation = {
  id: string;
  topic_id: string | null;
  status: "pending" | "completed" | "postponed";
  status_set_by_user: boolean;
  status_changed_at: string | null;
};

/**
 * Tamamlanmış bir öneri, tamamlandığı günden sonraki bir denemede konu yine
 * kaçırıldıysa yeniden açılır (PRD §8.5: "önceki çalışmadan sonraki değişim").
 */
export function shouldReopen(prev: ExistingRecommendation, signal: TopicSignal): boolean {
  if (prev.status !== "completed" || !prev.status_changed_at || !signal.lastMissedDate) return false;
  return signal.lastMissedDate > prev.status_changed_at.slice(0, 10);
}

type Supabase = {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

type FactRow = {
  exam_id: string;
  subject_code: string;
  topic_id: string | null;
  outcome: QuestionFact["outcome"];
  exams: { exam_date: string };
};

/** Önerileri yeniden hesaplar. Kullanıcının elle değiştirdiği durum ve öncelik korunur. */
export async function recomputeRecommendations(supabase: Supabase, profileId: string) {
  const facts = await fetchAllRows<FactRow>((from, to) =>
    supabase
      .from("exam_question_results")
      .select("id, exam_id, subject_code, topic_id, outcome, exams!inner(exam_date, student_profile_id, import_status)")
      .eq("exams.student_profile_id", profileId)
      .eq("exams.import_status", "verified")
      .not("topic_id", "is", null)
      .order("id")
      .range(from, to),
  );

  const signals = computeTopicSignals(
    facts.map((f) => ({
      exam_id: f.exam_id,
      exam_date: f.exams.exam_date,
      subject_code: f.subject_code,
      topic_id: f.topic_id,
      outcome: f.outcome,
    })),
  );

  const { data: existingData, error: existingError } = await supabase
    .from("study_recommendations")
    .select("id, topic_id, status, status_set_by_user, status_changed_at")
    .eq("student_profile_id", profileId);
  if (existingError) throw existingError;
  const existing = (existingData ?? []) as ExistingRecommendation[];
  const byTopic = new Map(existing.filter((r) => r.topic_id).map((r) => [r.topic_id!, r]));

  // Durum alanları gönderilmez: yeni satır 'pending' başlar, mevcut satırın durumu korunur
  if (signals.length) {
    const { error } = await supabase.from("study_recommendations").upsert(
      signals.map((s) => ({
        student_profile_id: profileId,
        topic_id: s.topic_id,
        subject_code: s.subject_code,
        recommendation_type: s.type,
        reason: s.reason,
        priority: s.score,
      })),
      { onConflict: "student_profile_id,topic_id" },
    );
    if (error) throw error;
  }

  const reopen = signals.flatMap((s) => {
    const prev = byTopic.get(s.topic_id);
    return prev && shouldReopen(prev, s) ? [{ id: prev.id, reason: REOPEN_PREFIX + s.reason }] : [];
  });
  for (const r of reopen) {
    const { error } = await supabase
      .from("study_recommendations")
      .update({ status: "pending", status_set_by_user: false, status_changed_at: new Date().toISOString(), reason: r.reason })
      .eq("id", r.id);
    if (error) throw error;
  }

  // Artık kriteri karşılamayan, kullanıcının dokunmadığı bekleyen öneriler kaldırılır
  const active = new Set(signals.map((s) => s.topic_id));
  const stale = existing
    .filter((r) => !(r.topic_id && active.has(r.topic_id)) && !r.status_set_by_user && r.status === "pending")
    .map((r) => r.id);
  if (stale.length) {
    const { error } = await supabase.from("study_recommendations").delete().in("id", stale);
    if (error) throw error;
  }

  return signals.length;
}
