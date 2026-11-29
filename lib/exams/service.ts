import "server-only";
import { recomputeRecommendations } from "@/lib/analytics/recommendations";
import type { ApiContext } from "@/lib/auth/api";
import { loadExamDetail } from "@/lib/data/exams";
import { computeNet, NET_FORMULA_VERSION } from "@/lib/domain/net";
import { normalizeName } from "@/lib/domain/text";
import { diffDrafts } from "@/lib/import/payload";
import { PDF_BUCKET } from "@/lib/import/service";
import { examDraftSchema } from "@/lib/parser/types";
import { hasBlockingIssues, validateDraft, type Issue } from "@/lib/parser/validate";
import { logError } from "@/lib/telemetry";
import { examToDraft } from "./draft";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

export type UpdateResult =
  | { ok: true; changed: boolean }
  | { ok: false; status: number; message: string; issues?: Issue[] };

export async function updateExam(ctx: Ctx, examId: string, rawDraft: unknown, reason: string): Promise<UpdateResult> {
  const parsed = examDraftSchema.safeParse(rawDraft);
  if (!parsed.success) return { ok: false, status: 400, message: "Gönderilen veri biçimi geçersiz." };
  const draft = parsed.data;

  const current = await loadExamDetail(ctx.supabase, ctx.profileId, examId);
  if (!current) return { ok: false, status: 404, message: "Sınav bulunamadı." };
  if (draft.exam.exam_type !== current.exam.exam_type) {
    return { ok: false, status: 400, message: "Kayıtlı bir sınavın türü değiştirilemez; sınavı silip yeniden ekleyin." };
  }

  const issues = validateDraft(draft);
  if (hasBlockingIssues(issues)) return { ok: false, status: 422, message: "Kaydetmeden önce hataları düzeltin.", issues };

  const changed = diffDrafts(examToDraft(current.exam), draft);
  if (!changed) return { ok: true, changed: false };

  const { error } = await ctx.supabase.rpc("update_exam", {
    p_exam_id: examId,
    p_payload: {
      exam: { ...draft.exam, exam_name_normalized: normalizeName(draft.exam.exam_name ?? "") },
      subjects: draft.subjects
        .filter((s) => s.subject_code)
        .map((s) => ({ ...s, computed_net: computeNet(s.correct_count, s.incorrect_count), net_formula_version: NET_FORMULA_VERSION })),
      changed_fields: changed,
      reason: reason.trim().slice(0, 500),
    },
  });
  // Başarısız güncelleme transaction içinde geri alınır; eski geçerli veri korunur.
  if (error) {
    logError("exam_update_failed", error);
    return { ok: false, status: 500, message: "Değişiklikler kaydedilemedi; mevcut kayıt korunuyor. Lütfen tekrar deneyin." };
  }
  await refreshRecommendations(ctx);
  return { ok: true, changed: true };
}

export async function deleteExam(ctx: Ctx, examId: string, deletePdf: boolean): Promise<boolean> {
  const { data: exam } = await ctx.supabase
    .from("exams")
    .select("id")
    .eq("id", examId)
    .eq("student_profile_id", ctx.profileId)
    .maybeSingle();
  if (!exam) return false;

  if (deletePdf) {
    const { data: docs } = await ctx.supabase.from("uploaded_documents").select("id, storage_key").eq("exam_id", examId);
    if (docs?.length) {
      const removed = await ctx.supabase.storage.from(PDF_BUCKET).remove(docs.map((d: { storage_key: string }) => d.storage_key));
      // Dosya silinemezse kayıt tutulur; böylece PDF sahipsiz kalmaz ve tekrar silinebilir.
      if (removed.error) throw new Error("PDF silinemedi; sınav silinmedi. Lütfen tekrar deneyin.");
      await ctx.supabase.from("uploaded_documents").delete().in("id", docs.map((d: { id: string }) => d.id));
    }
  }
  const { error } = await ctx.supabase.from("exams").delete().eq("id", examId);
  if (error) throw new Error("Sınav silinemedi.");
  await refreshRecommendations(ctx);
  return true;
}

export async function refreshRecommendations(ctx: Ctx) {
  try {
    await recomputeRecommendations(ctx.supabase, ctx.profileId);
  } catch (e) {
    // Öneri hesaplaması ana işlemi bozmaz; bir sonraki işlemde yeniden denenir.
    logError("recommendations_recompute_failed", e);
  }
}
