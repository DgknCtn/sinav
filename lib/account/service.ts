import "server-only";
import type { ApiContext } from "@/lib/auth/api";
import { PDF_BUCKET } from "@/lib/import/service";

type Ctx = Pick<ApiContext, "supabase" | "profileId" | "userId">;

/** Kullanıcının tüm verisinin JSON dökümü (PRD §10.3 veri dışa aktarma). PDF içerikleri dahil değildir. */
export async function exportAllData(ctx: Ctx) {
  const by = (table: string, cols = "*") =>
    ctx.supabase.from(table).select(cols).eq("student_profile_id", ctx.profileId);

  const [profile, exams, topics, goals, recs, docs] = await Promise.all([
    ctx.supabase.from("student_profiles").select("*").eq("id", ctx.profileId).maybeSingle(),
    by("exams", "*, exam_subject_results(*), exam_question_results(*), exam_revisions(*)"),
    by("topics"),
    by("target_goals"),
    by("study_recommendations"),
    by("uploaded_documents", "id, exam_id, original_filename, file_size, checksum, uploaded_at"),
  ]);

  return {
    exported_at: new Date().toISOString(),
    format_version: 1,
    profile: profile.data,
    exams: exams.data ?? [],
    topics: topics.data ?? [],
    target_goals: goals.data ?? [],
    study_recommendations: recs.data ?? [],
    uploaded_documents: docs.data ?? [],
  };
}

/**
 * Profil ve ona bağlı tüm verileri (sınavlar, sonuçlar, konular, hedefler, öneriler,
 * içe aktarma işleri ve PDF dosyaları) kalıcı olarak siler. Giriş hesabı silinmez.
 */
export async function deleteAllData(ctx: Ctx) {
  // Depolamadaki tüm PDF'ler (yalnızca kullanıcının kendi klasörü)
  const { data: files } = await ctx.supabase.storage.from(PDF_BUCKET).list(ctx.userId, { limit: 1000 });
  if (files?.length) {
    await ctx.supabase.storage.from(PDF_BUCKET).remove(files.map((f: { name: string }) => `${ctx.userId}/${f.name}`));
  }
  const { error } = await ctx.supabase.from("student_profiles").delete().eq("id", ctx.profileId);
  if (error) throw new Error("Veriler silinemedi.");
}
