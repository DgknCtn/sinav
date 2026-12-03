import "server-only";
import type { ApiContext } from "@/lib/auth/api";
import { PDF_BUCKET } from "@/lib/import/service";
import { fetchAllRows } from "@/lib/supabase/paginate";

type Ctx = Pick<ApiContext, "supabase" | "profileId" | "userId">;

/** Kullanıcının tüm verisinin JSON dökümü (PRD §10.3 veri dışa aktarma). PDF içerikleri dahil değildir. */
export async function exportAllData(ctx: Ctx) {
  const all = (table: string, cols = "*") =>
    fetchAllRows((from, to) =>
      ctx.supabase.from(table).select(cols).eq("student_profile_id", ctx.profileId).order("id").range(from, to),
    );

  // Bir sorgu başarısız olursa eksik bir döküm yerine hata döner
  const [profile, exams, topics, goals, recs, docs, jobs] = await Promise.all([
    ctx.supabase.from("student_profiles").select("*").eq("id", ctx.profileId).maybeSingle().then(({ data, error }) => {
      if (error) throw error;
      return data;
    }),
    all("exams", "*, exam_subject_results(*), exam_question_results(*), exam_revisions(*)"),
    all("topics"),
    all("target_goals"),
    all("study_recommendations"),
    all("uploaded_documents", "id, exam_id, original_filename, file_size, checksum, processing_status, uploaded_at"),
    all("import_jobs", "id, document_id, exam_id, parser_version, status, warnings, created_at, completed_at"),
  ]);

  return {
    exported_at: new Date().toISOString(),
    format_version: 2,
    profile,
    exams,
    topics,
    target_goals: goals,
    study_recommendations: recs,
    uploaded_documents: docs,
    import_jobs: jobs,
  };
}

/**
 * Profil ve ona bağlı tüm verileri (sınavlar, sonuçlar, konular, hedefler, öneriler,
 * içe aktarma işleri ve PDF dosyaları) kalıcı olarak siler. Giriş hesabı silinmez.
 * Dosyalar silinemezse profil de silinmez; böylece PDF'ler sahipsiz kalmaz.
 */
export async function deleteAllData(ctx: Ctx) {
  const bucket = ctx.supabase.storage.from(PDF_BUCKET);
  // Silinen dosyalar listeden düştüğü için her turda baştan okunur
  for (let round = 0; round < 100; round++) {
    const { data: files, error } = await bucket.list(ctx.userId, { limit: STORAGE_PAGE });
    if (error) throw new Error("PDF listesi okunamadı.");
    if (!files?.length) break;
    const removed = await bucket.remove(files.map((f: { name: string }) => `${ctx.userId}/${f.name}`));
    if (removed.error) throw new Error("PDF'ler silinemedi.");
    if (files.length < STORAGE_PAGE) break;
  }
  // Bildirim tercihleri ve kuyruğu profille birlikte silinir; cihaz abonelikleri kullanıcıya bağlı olduğundan ayrıca
  const subs = await ctx.supabase.from("push_subscriptions").delete().eq("owner_user_id", ctx.userId);
  if (subs.error) throw new Error("Bildirim cihazları silinemedi.");
  const { error } = await ctx.supabase.from("student_profiles").delete().eq("id", ctx.profileId);
  if (error) throw new Error("Veriler silinemedi.");
}

const STORAGE_PAGE = 100;
