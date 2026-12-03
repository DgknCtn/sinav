import "server-only";
import { after } from "next/server";
import { randomUUID } from "node:crypto";
import { recomputeRecommendations } from "@/lib/analytics/recommendations";
import type { ApiContext } from "@/lib/auth/api";
import { namesLikelySame, parseEdesisPdf } from "@/lib/parser/edesis";
import { checkPdfBytes, safeFilename } from "@/lib/parser/file";
import { notifyExamSaved } from "@/lib/notify";
import { linkPlannedExam } from "@/lib/calendar/service";
import { netsMatch } from "@/lib/domain/net";
import { PdfReadError } from "@/lib/parser/pdf-text";
import { examDraftSchema, type ExamDraft, type ParseResult } from "@/lib/parser/types";
import { hasBlockingIssues, validateDraft, type Issue } from "@/lib/parser/validate";
import { logError, track } from "@/lib/telemetry";
import { buildConfirmPayload, type ConfirmOptions } from "./payload";

export const PDF_BUCKET = "exam-pdfs";

type Ctx = Pick<ApiContext, "supabase" | "userId" | "profileId">;

export type ImportResult =
  | { ok: true; importId: string }
  | { ok: false; status: number; message: string };

/** Ayrıştırma sonucu ve işin meta bilgileri import_jobs.extracted_data içinde saklanır. */
export type StoredExtraction = {
  source_kind: "pdf" | "manual";
  template: ParseResult["template"] | null;
  original: ExamDraft | null;
  draft: ExamDraft;
  confidence: ParseResult["confidence"];
};

export const PENDING_IMPORT_TTL_DAYS = 30;

/**
 * Süresi dolan ara ayrıştırma sonuçlarını temizler (PRD §7.7). Onaylanmadan bırakılan
 * işler PDF'leriyle birlikte iptal edilir. Veritabanındaki günlük pg_cron işi yalnızca
 * kişisel verileri siler; depolamadaki dosyalar buradan temizlenir.
 */
async function purgeExpired(ctx: Ctx) {
  const now = new Date();
  await ctx.supabase
    .from("import_jobs")
    .update({ extracted_data: null, field_confidence: null })
    .eq("student_profile_id", ctx.profileId)
    .lt("purge_after", now.toISOString());

  const cutoff = new Date(now.getTime() - PENDING_IMPORT_TTL_DAYS * 86_400_000).toISOString();
  const { data: stale } = await ctx.supabase
    .from("import_jobs")
    .select("id")
    .eq("student_profile_id", ctx.profileId)
    .eq("status", "awaiting_confirmation")
    .lt("created_at", cutoff)
    .limit(50);
  for (const job of stale ?? []) await cancelImport(ctx, job.id as string);
}

/** Otomatik çekmede kaynağın kendi değerleri: PDF'ten okunanla uyuşmazsa uyarı eklenir. */
export type ImportCrossCheck = { totalNet: number | null; sourceLabel: string };

export async function createImportFromPdf(ctx: Ctx, file: File, crossCheck?: ImportCrossCheck): Promise<ImportResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkPdfBytes(bytes);
  if (!check.ok) return { ok: false, status: 400, message: check.message };

  await purgeExpired(ctx);

  // Ayrıştırma depolamadan önce yapılır: okunamayan dosya için kayıt bırakılmaz
  let parsed: ParseResult;
  try {
    parsed = await parseEdesisPdf(bytes);
  } catch (e) {
    track("exam_pdf_parse_failed", { reason: e instanceof PdfReadError ? e.code : "unknown" });
    if (e instanceof PdfReadError) return { ok: false, status: 422, message: e.message };
    return { ok: false, status: 422, message: "PDF işlenemedi. Lütfen dosyayı kontrol edip tekrar yükleyin." };
  }

  const documentId = randomUUID();
  const storageKey = `${ctx.userId}/${documentId}.pdf`;
  const upload = await ctx.supabase.storage
    .from(PDF_BUCKET)
    .upload(storageKey, bytes, { contentType: "application/pdf", upsert: false });
  if (upload.error) return { ok: false, status: 500, message: "PDF depolanamadı. Lütfen tekrar deneyin." };

  const { error: docError } = await ctx.supabase.from("uploaded_documents").insert({
    id: documentId,
    owner_user_id: ctx.userId,
    student_profile_id: ctx.profileId,
    storage_key: storageKey,
    original_filename: safeFilename(file.name),
    file_size: bytes.byteLength,
    checksum: check.checksum,
    processing_status: parsed.template === "unknown" ? "failed" : "parsed",
  });
  if (docError) {
    await ctx.supabase.storage.from(PDF_BUCKET).remove([storageKey]);
    return { ok: false, status: 500, message: "Dosya kaydı oluşturulamadı." };
  }

  const extraction: StoredExtraction = {
    source_kind: "pdf",
    template: parsed.template,
    original: parsed.draft,
    draft: parsed.draft,
    confidence: parsed.confidence,
  };
  const issues = validateDraft(parsed.draft);
  if (crossCheck?.totalNet != null && parsed.draft.exam.total_net != null && !netsMatch(crossCheck.totalNet, parsed.draft.exam.total_net)) {
    parsed.warnings.push(
      `${crossCheck.sourceLabel} toplam neti (${crossCheck.totalNet.toLocaleString("tr-TR")}) PDF'ten okunandan (${parsed.draft.exam.total_net.toLocaleString("tr-TR")}) farklı; lütfen kontrol edin.`,
    );
  }
  const { data: job, error: jobError } = await ctx.supabase
    .from("import_jobs")
    .insert({
      student_profile_id: ctx.profileId,
      document_id: documentId,
      parser_version: parsed.parserVersion,
      status: "awaiting_confirmation",
      extracted_data: extraction,
      field_confidence: parsed.confidence,
      validation_errors: issues,
      warnings: parsed.warnings,
    })
    .select("id")
    .single();
  if (jobError || !job) {
    logError("import_job_insert_failed", jobError);
    await ctx.supabase.from("uploaded_documents").delete().eq("id", documentId);
    await ctx.supabase.storage.from(PDF_BUCKET).remove([storageKey]);
    return { ok: false, status: 500, message: "İçe aktarma işi oluşturulamadı." };
  }

  track("exam_pdf_uploaded", { size: bytes.byteLength });
  track("exam_pdf_parse_succeeded", {
    template: parsed.template,
    questions: parsed.draft.questions.length,
    warnings: parsed.warnings.length,
  });
  return { ok: true, importId: job.id };
}

export async function createManualImport(ctx: Ctx, draft: ExamDraft): Promise<ImportResult> {
  const extraction: StoredExtraction = {
    source_kind: "manual",
    template: null,
    original: null,
    draft,
    confidence: {},
  };
  const { data: job, error } = await ctx.supabase
    .from("import_jobs")
    .insert({
      student_profile_id: ctx.profileId,
      status: "awaiting_confirmation",
      parser_version: "manual",
      extracted_data: extraction,
    })
    .select("id")
    .single();
  if (error || !job) return { ok: false, status: 500, message: "Kayıt hazırlanamadı." };
  return { ok: true, importId: job.id };
}

export type DuplicateInfo = {
  /** Aynı dosya daha önce yüklenip bir sınava bağlanmış */
  sameFile: { examId: string; examName: string }[];
  /** Aynı dosyanın henüz onaylanmamış başka bir yüklemesi var */
  pendingSameFile: number;
  /** Aynı tür + tarih + benzer ad ile kayıtlı doğrulanmış sınavlar */
  likely: { id: string; exam_name: string; exam_date: string; source_kind: string }[];
  /** Bu sınavın "özet" kaydı (yükseltme adayı) */
  upgradeCandidate: { id: string; exam_name: string } | null;
  /** Geçmiş tablosundaki satırların zaten kayıtlı olup olmadığı (row_no → exam id) */
  historyExisting: Record<number, string>;
};

export async function getImportView(ctx: Ctx, importId: string) {
  const { data: job } = await ctx.supabase
    .from("import_jobs")
    .select("id, status, parser_version, document_id, exam_id, extracted_data, warnings, created_at")
    .eq("id", importId)
    .eq("student_profile_id", ctx.profileId)
    .maybeSingle();
  if (!job) return null;

  const extraction = job.extracted_data as StoredExtraction | null;
  let checksum: string | null = null;
  let filename: string | null = null;
  if (job.document_id) {
    const { data: doc } = await ctx.supabase
      .from("uploaded_documents")
      .select("checksum, original_filename")
      .eq("id", job.document_id)
      .maybeSingle();
    checksum = doc?.checksum ?? null;
    filename = doc?.original_filename ?? null;
  }

  const duplicates = extraction ? await findDuplicates(ctx, extraction.draft, checksum, job.document_id) : null;

  return {
    id: job.id as string,
    status: job.status as string,
    examId: job.exam_id as string | null,
    documentId: job.document_id as string | null,
    filename,
    warnings: (job.warnings ?? []) as string[],
    extraction,
    duplicates,
  };
}

export async function findDuplicates(
  ctx: Ctx,
  draft: ExamDraft,
  checksum: string | null,
  ownDocumentId: string | null,
): Promise<DuplicateInfo> {
  const result: DuplicateInfo = { sameFile: [], pendingSameFile: 0, likely: [], upgradeCandidate: null, historyExisting: {} };

  if (checksum) {
    let q = ctx.supabase
      .from("uploaded_documents")
      .select("exam_id, exams(exam_name)")
      .eq("student_profile_id", ctx.profileId)
      .eq("checksum", checksum)
      .not("exam_id", "is", null);
    if (ownDocumentId) q = q.neq("id", ownDocumentId);
    const { data } = await q;
    const rows = (data ?? []) as unknown as { exam_id: string; exams: { exam_name: string } | null }[];
    result.sameFile = rows.map((d) => ({ examId: d.exam_id, examName: d.exams?.exam_name ?? "" }));

    let pending = ctx.supabase
      .from("uploaded_documents")
      .select("id", { count: "exact", head: true })
      .eq("student_profile_id", ctx.profileId)
      .eq("checksum", checksum)
      .is("exam_id", null);
    if (ownDocumentId) pending = pending.neq("id", ownDocumentId);
    const { count } = await pending;
    result.pendingSameFile = count ?? 0;
  }

  const { data: exams } = await ctx.supabase
    .from("exams")
    .select("id, exam_type, exam_name, exam_date, source_kind")
    .eq("student_profile_id", ctx.profileId)
    .eq("import_status", "verified");

  for (const e of exams ?? []) {
    if (
      draft.exam.exam_type &&
      e.exam_type === draft.exam.exam_type &&
      e.exam_date === draft.exam.exam_date &&
      draft.exam.exam_name &&
      namesLikelySame(e.exam_name, draft.exam.exam_name)
    ) {
      if (e.source_kind === "history_table") result.upgradeCandidate = { id: e.id, exam_name: e.exam_name };
      else result.likely.push(e);
    }
    for (const h of draft.history) {
      if (e.exam_type === draft.exam.exam_type && e.exam_date === h.exam_date && namesLikelySame(e.exam_name, h.exam_name)) {
        result.historyExisting[h.row_no] = e.id;
      }
    }
  }
  return result;
}

export type ConfirmResult =
  | { ok: true; examId: string }
  | { ok: false; status: number; message: string; issues?: Issue[]; needsDuplicateConsent?: boolean };

export async function confirmImport(
  ctx: Ctx,
  importId: string,
  input: { draft: unknown; options: ConfirmOptions; allowDuplicate: boolean },
): Promise<ConfirmResult> {
  const parsed = examDraftSchema.safeParse(input.draft);
  if (!parsed.success) return { ok: false, status: 400, message: "Gönderilen veri biçimi geçersiz." };
  const draft = parsed.data;

  const view = await getImportView(ctx, importId);
  if (!view || !view.extraction) return { ok: false, status: 404, message: "İçe aktarma bulunamadı." };
  if (view.status === "completed" && view.examId) return { ok: true, examId: view.examId };
  if (view.status !== "awaiting_confirmation") {
    return { ok: false, status: 409, message: "Bu içe aktarma artık onaylanamaz." };
  }

  const issues = validateDraft(draft);
  if (hasBlockingIssues(issues)) {
    return { ok: false, status: 422, message: "Kaydetmeden önce hataları düzeltin.", issues };
  }

  const dup = await findDuplicates(ctx, draft, null, null);
  const upgradeExamId = input.options.upgradeExamId;
  if (upgradeExamId && dup.upgradeCandidate?.id !== upgradeExamId) {
    return { ok: false, status: 409, message: "Tamamlanacak özet kayıt bulunamadı." };
  }
  if (!upgradeExamId && (dup.likely.length > 0 || view.duplicates?.sameFile.length) && !input.allowDuplicate) {
    return {
      ok: false,
      status: 409,
      message: "Bu sınav zaten kayıtlı görünüyor. Yine de kaydetmek için onay verin.",
      needsDuplicateConsent: true,
    };
  }
  // Zaten kayıtlı geçmiş satırları tekrar oluşturulmaz
  const historyRows = input.options.historyRows.filter((n) => !dup.historyExisting[n]);

  const { data: topics } = await ctx.supabase
    .from("topics")
    .select("id, subject_code, name, aliases")
    .eq("student_profile_id", ctx.profileId);

  const payload = buildConfirmPayload({
    draft,
    original: view.extraction.original,
    sourceKind: view.extraction.source_kind,
    options: { historyRows, upgradeExamId },
    topics: topics ?? [],
  });

  const { data: examId, error } = await ctx.supabase.rpc("confirm_import", {
    p_import_id: importId,
    p_payload: payload,
  });
  if (error || !examId) {
    const mapped = mapConfirmError(error);
    if (!mapped) logError("confirm_import_failed", error);
    return mapped ?? { ok: false, status: 500, message: "Kayıt tamamlanamadı; hiçbir değişiklik yapılmadı. Lütfen tekrar deneyin." };
  }

  track("exam_import_confirmed", { source: view.extraction.source_kind, history: historyRows.length });
  if (payload.corrections) track("exam_import_corrected", { fields: Object.keys(payload.corrections).length });

  try {
    await recomputeRecommendations(ctx.supabase, ctx.profileId);
  } catch (e) {
    // Öneri hesaplaması kaydı geri almaz; bir sonraki işlemde yeniden denenir.
    logError("recommendations_recompute_failed", e);
  }
  // Takvimdeki aynı gün + türdeki deneme "girildi" olarak bu sonuca bağlanır
  if (draft.exam.exam_date && draft.exam.exam_type) {
    await linkPlannedExam(ctx, { id: examId as string, exam_date: draft.exam.exam_date, exam_type: draft.exam.exam_type }).catch((e) =>
      logError("planned_exam_link_failed", e),
    );
  }
  // Bildirim yanıtı bekletmez; gönderilemezse kuyruk saat başı yeniden dener
  const profileId = ctx.profileId;
  after(() => notifyExamSaved(profileId, examId as string));
  return { ok: true, examId: examId as string };
}

/** confirm_import RPC'sinin iş kuralı hataları kullanıcıya anlamlı durum koduyla döner. */
function mapConfirmError(error: { message?: string; code?: string } | null): ConfirmResult | null {
  const msg = error?.message ?? "";
  if (msg.includes("import_not_confirmable")) return { ok: false, status: 409, message: "Bu içe aktarma artık onaylanamaz." };
  if (msg.includes("upgrade_target_invalid")) return { ok: false, status: 409, message: "Tamamlanacak özet kayıt bulunamadı." };
  if (msg.includes("import_not_found")) return { ok: false, status: 404, message: "İçe aktarma bulunamadı." };
  if (msg.includes("topic_not_owned")) return { ok: false, status: 422, message: "Gönderilen konu bilgisi geçersiz." };
  if (error?.code === "23514") return { ok: false, status: 422, message: "Değerlerden biri geçerli aralığın dışında; lütfen kontrol edin." };
  return null;
}

/** İçe aktarmayı iptal eder; bağlanmamış PDF ve kaydı silinir. */
export async function cancelImport(ctx: Ctx, importId: string) {
  const view = await getImportView(ctx, importId);
  if (!view || view.status !== "awaiting_confirmation") return false;
  await ctx.supabase
    .from("import_jobs")
    .update({ status: "cancelled", extracted_data: null, completed_at: new Date().toISOString() })
    .eq("id", importId);
  if (view.documentId) {
    const { data: doc } = await ctx.supabase
      .from("uploaded_documents")
      .select("storage_key, exam_id")
      .eq("id", view.documentId)
      .maybeSingle();
    if (doc && !doc.exam_id) {
      await ctx.supabase.storage.from(PDF_BUCKET).remove([doc.storage_key]);
      await ctx.supabase.from("uploaded_documents").delete().eq("id", view.documentId);
    }
  }
  return true;
}

