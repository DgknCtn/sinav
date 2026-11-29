import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { parseFilters } from "@/lib/analytics/filters";
import { applyFilters } from "@/lib/analytics/series";
import { badRequest, getApiContext, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { loadExamsWithSubjects } from "@/lib/data/exams";
import { confirmImport, createManualImport } from "@/lib/import/service";
import { examDraftSchema } from "@/lib/parser/types";

/** GET /api/exams?type=TYT&from=…&to=…&last=5 — en yeniden en eskiye */
export const GET = withErrorHandling("exams_get", async (request: NextRequest) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const exams = applyFilters(await loadExamsWithSubjects(ctx.supabase, ctx.profileId), filters).reverse();
  return NextResponse.json({ exams });
});

const createSchema = z.object({ draft: examDraftSchema, allowDuplicate: z.boolean().default(false) });

/** POST /api/exams — elle sınav kaydı (aynı doğrulama ve transaction akışı kullanılır) */
export const POST = withErrorHandling("exams_post", async (request: NextRequest) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const body = createSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest("Geçersiz istek gövdesi.");

  const job = await createManualImport(ctx, body.data.draft);
  if (!job.ok) return NextResponse.json({ error: "create_failed", message: job.message }, { status: job.status });
  const result = await confirmImport(ctx, job.importId, {
    draft: body.data.draft,
    options: { historyRows: [], upgradeExamId: null },
    allowDuplicate: body.data.allowDuplicate,
  });
  if (!result.ok) {
    await ctx.supabase.from("import_jobs").update({ status: "cancelled" }).eq("id", job.importId);
    return NextResponse.json({ error: "create_failed", message: result.message, issues: result.issues }, { status: result.status });
  }
  return NextResponse.json({ examId: result.examId }, { status: 201 });
});
