import { NextResponse, type NextRequest } from "next/server";
import { getApiContext, isUuid, notFound, unauthorized } from "@/lib/auth/api";
import { getImportView } from "@/lib/import/service";

export async function GET(_req: NextRequest, { params }: RouteContext<"/api/imports/[id]">) {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const view = await getImportView(ctx, id);
  if (!view) return notFound();
  return NextResponse.json({
    importId: view.id,
    status: view.status,
    examId: view.examId,
    draft: view.extraction?.draft ?? null,
    confidence: view.extraction?.confidence ?? {},
    warnings: view.warnings,
    duplicates: view.duplicates,
  });
}
