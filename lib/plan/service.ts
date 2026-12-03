import "server-only";
import { z } from "zod";
import type { ApiContext } from "@/lib/auth/api";
import { SUBJECT_BY_CODE } from "@/lib/domain/subjects";
import { listRecommendations, setRecommendationStatus } from "@/lib/topics/service";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

export type StudyTask = {
  id: string;
  week_start: string;
  title: string;
  subject_code: string | null;
  topic_id: string | null;
  recommendation_id: string | null;
  status: "todo" | "done";
  done_at: string | null;
  sort_order: number;
};

const COLS = "id, week_start, title, subject_code, topic_id, recommendation_id, status, done_at, sort_order";
export const PLAN_SIZE = 6;
const TYPE_LABEL = { review: "konu tekrarı", practice: "soru pratiği", analysis: "analiz" } as const;

export async function listWeekTasks(ctx: Ctx, week: string): Promise<StudyTask[]> {
  const { data, error } = await ctx.supabase
    .from("study_tasks")
    .select(COLS)
    .eq("student_profile_id", ctx.profileId)
    .eq("week_start", week)
    .order("sort_order")
    .order("created_at");
  if (error) throw new Error("Plan okunamadı.");
  return (data ?? []) as StudyTask[];
}

/** Haftalara göre tamamlanma oranı (rapor ve özet için). */
export async function weeklyCompletion(ctx: Ctx, fromWeek: string) {
  const { data } = await ctx.supabase
    .from("study_tasks")
    .select("week_start, status")
    .eq("student_profile_id", ctx.profileId)
    .gte("week_start", fromWeek);
  const byWeek = new Map<string, { total: number; done: number }>();
  for (const r of (data ?? []) as { week_start: string; status: string }[]) {
    const w = byWeek.get(r.week_start) ?? { total: 0, done: 0 };
    w.total++;
    if (r.status === "done") w.done++;
    byWeek.set(r.week_start, w);
  }
  return [...byWeek.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([week, v]) => ({ week, ...v }));
}

/**
 * Bekleyen önerilerin en öncelikli olanlarından hafta planı oluşturur. Bu haftaya
 * zaten eklenmiş öneriler tekrar eklenmez; elle eklenen görevler korunur.
 */
export async function fillWeekFromRecommendations(ctx: Ctx, week: string, limit = PLAN_SIZE) {
  const [recs, current] = await Promise.all([listRecommendations(ctx), listWeekTasks(ctx, week)]);
  const already = new Set(current.map((t) => t.recommendation_id).filter(Boolean));
  const room = Math.max(0, limit - current.filter((t) => t.recommendation_id).length);
  const picks = recs.filter((r) => r.status === "pending" && !already.has(r.id)).slice(0, room);
  if (!picks.length) return 0;
  const start = current.reduce((m, t) => Math.max(m, t.sort_order), 0) + 1;
  const { error } = await ctx.supabase.from("study_tasks").insert(
    picks.map((r, i) => ({
      student_profile_id: ctx.profileId,
      week_start: week,
      title: `${r.topics?.name ?? "Konu"} — ${TYPE_LABEL[r.recommendation_type]}`,
      subject_code: r.subject_code,
      topic_id: r.topic_id,
      recommendation_id: r.id,
      sort_order: start + i,
    })),
  );
  if (error) throw new Error("Plan oluşturulamadı.");
  return picks.length;
}

/**
 * Tek bir öneriyi haftanın planına ekler ("Plana ekle"). Öneri bekleyen durumda ve bu
 * profilin olmalı; aynı hafta zaten plandaysa ikinci görev oluşturulmaz.
 */
export async function addRecommendationToWeek(ctx: Ctx, week: string, recommendationId: string) {
  const [recs, current] = await Promise.all([listRecommendations(ctx), listWeekTasks(ctx, week)]);
  const rec = recs.find((r) => r.id === recommendationId && r.status === "pending");
  if (!rec) return { ok: false as const, message: "Öneri bulunamadı." };
  if (current.some((t) => t.recommendation_id === rec.id)) return { ok: true as const, already: true };
  const { error } = await ctx.supabase.from("study_tasks").insert({
    student_profile_id: ctx.profileId,
    week_start: week,
    title: `${rec.topics?.name ?? "Konu"} — ${TYPE_LABEL[rec.recommendation_type]}`,
    subject_code: rec.subject_code,
    topic_id: rec.topic_id,
    recommendation_id: rec.id,
    sort_order: current.reduce((m, t) => Math.max(m, t.sort_order), 0) + 1,
  });
  if (error) return { ok: false as const, message: "Plana eklenemedi." };
  return { ok: true as const, already: false };
}

/** Bu haftanın planındaki öneri kimlikleri ("Planda" durumunu göstermek için). */
export async function plannedRecommendationIds(ctx: Ctx, week: string): Promise<Set<string>> {
  const tasks = await listWeekTasks(ctx, week);
  return new Set(tasks.map((t) => t.recommendation_id).filter((id): id is string => Boolean(id)));
}

export const manualTaskSchema = z.object({
  title: z.string().trim().min(1, "Görev adı gerekli.").max(160, "Görev adı en fazla 160 karakter olabilir."),
  subject_code: z.preprocess((v) => (v === "" ? null : v), z.string().refine((c) => SUBJECT_BY_CODE.has(c)).nullable()),
});

export async function addManualTask(ctx: Ctx, week: string, raw: unknown) {
  const parsed = manualTaskSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Geçersiz görev." };
  const current = await listWeekTasks(ctx, week);
  const { error } = await ctx.supabase.from("study_tasks").insert({
    ...parsed.data,
    student_profile_id: ctx.profileId,
    week_start: week,
    sort_order: current.reduce((m, t) => Math.max(m, t.sort_order), 0) + 1,
  });
  if (error) return { ok: false as const, message: "Görev eklenemedi." };
  return { ok: true as const };
}

/** Görev tamamlanınca bağlı öneri de tamamlanır; geri alınca öneri listeye döner. */
export async function setTaskDone(ctx: Ctx, id: string, done: boolean) {
  const { data, error } = await ctx.supabase
    .from("study_tasks")
    .update({ status: done ? "done" : "todo", done_at: done ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("student_profile_id", ctx.profileId)
    .select("recommendation_id")
    .maybeSingle();
  if (error) throw new Error("Görev güncellenemedi.");
  if (!data) return false;
  if (data.recommendation_id) await setRecommendationStatus(ctx, data.recommendation_id, done ? "completed" : "pending");
  return true;
}

export async function deleteTask(ctx: Ctx, id: string) {
  const { data } = await ctx.supabase.from("study_tasks").delete().eq("id", id).eq("student_profile_id", ctx.profileId).select("id");
  return (data ?? []).length > 0;
}
