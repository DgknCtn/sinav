import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, getApiContext, isUuid, notFound, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { loadExamDetail } from "@/lib/data/exams";
import { deleteExam, updateExam } from "@/lib/exams/service";

export const GET = withErrorHandling("exams_id_get", async (_req: NextRequest, { params }: RouteContext<"/api/exams/[id]">) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const detail = await loadExamDetail(ctx.supabase, ctx.profileId, id);
  if (!detail) return notFound();
  return NextResponse.json(detail);
});

const patchSchema = z.object({ draft: z.unknown(), reason: z.string().max(500).default("") });

/** PATCH /api/exams/{id} — tam taslak gönderilir; değişiklikler revizyon olarak kaydedilir. */
export const PATCH = withErrorHandling("exams_id_patch", async (request: NextRequest, { params }: RouteContext<"/api/exams/[id]">) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const body = patchSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest("Geçersiz istek gövdesi.");
  const result = await updateExam(ctx, id, body.data.draft, body.data.reason);
  if (!result.ok) {
    return NextResponse.json({ error: "update_failed", message: result.message, issues: result.issues }, { status: result.status });
  }
  return NextResponse.json({ examId: id, changed: result.changed });
});

/** DELETE /api/exams/{id}?deletePdf=1 */
export const DELETE = withErrorHandling("exams_id_delete", async (request: NextRequest, { params }: RouteContext<"/api/exams/[id]">) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const ok = await deleteExam(ctx, id, request.nextUrl.searchParams.get("deletePdf") === "1");
  return ok ? new NextResponse(null, { status: 204 }) : notFound();
});
