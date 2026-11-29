import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { ImportReview } from "@/components/import/import-review";
import { ImportSteps } from "@/components/import/import-steps";
import { buttonVariants } from "@/components/ui/button";
import { isUuid } from "@/lib/auth/api";
import { requireProfile } from "@/lib/auth/session";
import { getImportView, PDF_BUCKET } from "@/lib/import/service";

export const metadata: Metadata = { title: "Sonuçları doğrula" };

export default async function ImportReviewPage({ params }: PageProps<"/import/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, userId, profile } = await requireProfile();
  const view = await getImportView({ supabase, userId, profileId: profile.id }, id);
  if (!view) notFound();
  if (view.status === "completed" && view.examId) redirect(`/exams/${view.examId}`);

  if (view.status !== "awaiting_confirmation" || !view.extraction) {
    return (
      <>
        <PageHeader title="İçe aktarma kapandı" description="Bu içe aktarma iptal edilmiş veya süresi dolmuş." />
        <Link href="/import" className={buttonVariants()}>Yeni sınav ekle</Link>
      </>
    );
  }

  let pdfUrl: string | null = null;
  if (view.documentId) {
    const { data: doc } = await supabase.from("uploaded_documents").select("storage_key").eq("id", view.documentId).maybeSingle();
    if (doc) {
      const { data } = await supabase.storage.from(PDF_BUCKET).createSignedUrl(doc.storage_key, 300);
      pdfUrl = data?.signedUrl ?? null;
    }
  }

  const manual = view.extraction.source_kind === "manual";
  return (
    <>
      <PageHeader
        title={manual ? "Sonuçları elle gir" : "Sonuçları doğrula"}
        description={
          manual
            ? "Değerleri girin; kaydetmeden önce tutarlılık kontrolleri çalışır."
            : "PDF'den çıkarılan değerleri kontrol edin. Hiçbir sonuç sizin onayınız olmadan kaydedilmez."
        }
      />
      {view.examId ? null : <ImportSteps current={2} manual={manual} />}
      <ImportReview
        importId={view.id}
        sourceKind={view.extraction.source_kind}
        initialDraft={view.extraction.draft}
        confidence={view.extraction.confidence}
        parserWarnings={view.warnings}
        duplicates={view.duplicates}
        pdfUrl={pdfUrl}
        filename={view.filename}
      />
    </>
  );
}
