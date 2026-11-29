import { NextResponse, type NextRequest } from "next/server";
import { getApiContext, isUuid, notFound, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { PDF_BUCKET } from "@/lib/import/service";

/**
 * Yetkili PDF indirme: dosya sahibinin oturumu doğrulanır, 60 saniyelik imzalı URL'ye yönlendirilir.
 */
export const GET = withErrorHandling("documents_id_download_get", async (_req: NextRequest, { params }: RouteContext<"/api/documents/[id]/download">) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const { data: doc } = await ctx.supabase
    .from("uploaded_documents")
    .select("storage_key, original_filename")
    .eq("id", id)
    .eq("owner_user_id", ctx.userId)
    .maybeSingle();
  if (!doc) return notFound();

  const { data, error } = await ctx.supabase.storage
    .from(PDF_BUCKET)
    .createSignedUrl(doc.storage_key, 60, { download: doc.original_filename });
  if (error || !data) return notFound();

  const res = NextResponse.redirect(data.signedUrl, 302);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
});
