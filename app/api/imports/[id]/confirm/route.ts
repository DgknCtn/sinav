import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, getApiContext, isUuid, notFound, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { confirmImport } from "@/lib/import/service";

const bodySchema = z.object({
  draft: z.unknown(),
  historyRows: z.array(z.number().int()).default([]),
  upgradeExamId: z.uuid().nullable().default(null),
  allowDuplicate: z.boolean().default(false),
});

/** POST /api/imports/{id}/confirm — doğrulanmış taslağı kalıcı sınav kaydına dönüştürür. */
export const POST = withErrorHandling("imports_id_confirm_post", async (request: NextRequest, { params }: RouteContext<"/api/imports/[id]/confirm">) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest("Geçersiz istek gövdesi.");

  const result = await confirmImport(ctx, id, {
    draft: body.data.draft,
    options: { historyRows: body.data.historyRows, upgradeExamId: body.data.upgradeExamId },
    allowDuplicate: body.data.allowDuplicate,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: "confirm_failed", message: result.message, issues: result.issues },
      { status: result.status },
    );
  }
  return NextResponse.json({ examId: result.examId, status: "completed" });
});
