import { NextResponse, type NextRequest } from "next/server";
import { badRequest, getApiContext, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { createImportFromPdf, getImportView } from "@/lib/import/service";
import { MAX_PDF_BYTES } from "@/lib/parser/file";

// PDF ayrıştırma/üretimi varsayılan sunucusuz süre sınırını aşabilir
export const maxDuration = 30;

/** POST /api/imports — multipart/form-data, alan adı: "file" */
export const POST = withErrorHandling("imports_post", async (request: NextRequest) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();

  // Gövde belleğe okunmadan önce reddedilir (multipart ek yükü için küçük pay)
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_PDF_BYTES + 64 * 1024) {
    return NextResponse.json(
      { error: "too_large", message: `Dosya en fazla ${MAX_PDF_BYTES / 1024 / 1024} MB olabilir.` },
      { status: 413 },
    );
  }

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
});
