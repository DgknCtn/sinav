import "server-only";
import type { ApiContext } from "@/lib/auth/api";
import type { TopicFact } from "@/lib/analytics/topics";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { track } from "@/lib/telemetry";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

export async function loadTopicFacts(ctx: Ctx): Promise<TopicFact[]> {
  type Row = {
    exam_id: string;
    subject_code: string;
    topic_id: string | null;
    outcome: TopicFact["outcome"];
    exams: { exam_date: string; exam_name: string; exam_type: "TYT" | "AYT" };
  };
  let rows: Row[];
  try {
    rows = await fetchAllRows<Row>((from, to) =>
      ctx.supabase
        .from("exam_question_results")
        .select("id, exam_id, subject_code, topic_id, outcome, exams!inner(exam_date, exam_name, exam_type, student_profile_id, import_status)")
        .eq("exams.student_profile_id", ctx.profileId)
        .eq("exams.import_status", "verified")
        .order("id")
        .range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>,
    );
  } catch {
    throw new Error("Konu sonuçları okunamadı.");
  }
  return rows.map((r) => ({
    exam_id: r.exam_id,
    exam_date: r.exams.exam_date,
    exam_name: r.exams.exam_name,
    exam_type: r.exams.exam_type,
    subject_code: r.subject_code,
    topic_id: r.topic_id,
    outcome: r.outcome,
  }));
}

export async function loadTopics(ctx: Ctx) {
  const { data } = await ctx.supabase
    .from("topics")
    .select("id, subject_code, name, aliases")
    .eq("student_profile_id", ctx.profileId)
    .order("name");
  return (data ?? []) as { id: string; subject_code: string; name: string; aliases: string[] }[];
}

export async function listRecommendations(ctx: Ctx) {
  const { data } = await ctx.supabase
    .from("study_recommendations")
    .select("id, subject_code, topic_id, recommendation_type, reason, priority, user_priority, effective_priority, status, status_set_by_user, updated_at, topics(name)")
    .eq("student_profile_id", ctx.profileId)
    .order("effective_priority", { ascending: false });
  return (data ?? []) as unknown as {
    id: string;
    subject_code: string;
    topic_id: string | null;
    recommendation_type: "review" | "practice" | "analysis";
    reason: string;
    priority: number;
    user_priority: number | null;
    effective_priority: number;
    status: "pending" | "completed" | "postponed";
    status_set_by_user: boolean;
    updated_at: string;
    topics: { name: string } | null;
  }[];
}

export async function setRecommendationStatus(
  ctx: Ctx,
  id: string,
  status: "pending" | "completed" | "postponed",
  priority?: number,
) {
  const patch: Record<string, unknown> = {
    status,
    status_set_by_user: status !== "pending",
    status_changed_at: new Date().toISOString(),
  };
  if (priority != null) {
    // Yeniden hesaplama yalnızca `priority`'yi günceller; kullanıcı önceliği ayrı tutulur.
    patch.user_priority = Math.max(0, Math.min(5, priority));
    patch.status_set_by_user = true;
  }
  const { data, error } = await ctx.supabase
    .from("study_recommendations")
    .update(patch)
    .eq("id", id)
    .eq("student_profile_id", ctx.profileId)
    .select("id");
  if (error) throw new Error("Öneri güncellenemedi.");
  if (status === "completed") track("recommendation_completed");
  return (data ?? []).length > 0;
}

/** Aynı konunun farklı yazımlarını birleştirir (soru sonuçları hedef konuya taşınır). */
export async function mergeTopics(ctx: Ctx, sourceId: string, targetId: string) {
  if (sourceId === targetId) return false;
  const topics = await loadTopics(ctx);
  const source = topics.find((t) => t.id === sourceId);
  const target = topics.find((t) => t.id === targetId);
  if (!source || !target || source.subject_code !== target.subject_code) return false;

  await ctx.supabase.from("exam_question_results").update({ topic_id: targetId }).eq("topic_id", sourceId);
  const aliases = [...new Set([...target.aliases, source.name, ...source.aliases])].filter((a) => a !== target.name);
  await ctx.supabase.from("topics").update({ aliases }).eq("id", targetId);
  await ctx.supabase.from("study_recommendations").delete().eq("topic_id", sourceId);
  await ctx.supabase.from("topics").delete().eq("id", sourceId);
  return true;
}
