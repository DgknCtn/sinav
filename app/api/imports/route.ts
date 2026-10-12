import { NextResponse, type NextRequest } from "next/server";
import { badRequest, getApiContext, unauthorized } from "@/lib/auth/api";
import { createImportFromPdf, getImportView } from "@/lib/import/service";

/** POST /api/imports — multipart/form-data, alan adı: "file" */
export async function POST(request: NextRequest) {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return badRequest("PDF dosyası gönderilmedi.");

  const result = await createImportFromPdf(ctx, file);
  if (!result.ok) {
    return NextResponse.json({ error: "import_failed", message: result.message }, { status: result.status });
  }
  const view = await getImportView(ctx, result.importId);
  return NextResponse.json(
    {
      importId: result.importId,
      status: view?.status,
      exam: view?.extraction?.draft.exam,
      warnings: view?.warnings ?? [],
      duplicates: view?.duplicates,
    },
    { status: 201 },
  );
}
