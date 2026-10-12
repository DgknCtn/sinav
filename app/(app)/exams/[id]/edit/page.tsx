import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { ImportReview } from "@/components/import/import-review";
import { isUuid } from "@/lib/auth/api";
import { requireProfile } from "@/lib/auth/session";
import { loadExamDetail } from "@/lib/data/exams";
import { examToDraft } from "@/lib/exams/draft";

export const metadata: Metadata = { title: "Sınavı düzenle" };

export default async function EditExamPage({ params }: PageProps<"/exams/[id]/edit">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, profile } = await requireProfile();
  const detail = await loadExamDetail(supabase, profile.id, id);
  if (!detail) notFound();

  return (
    <>
      <PageHeader
        title="Sınavı düzenle"
        description="Değişiklikler kaydedilince düzeltme geçmişine eklenir; grafikler ve analizler yeniden hesaplanır."
      />
      <ImportReview
        mode="edit"
        examId={id}
        sourceKind={detail.exam.source_kind === "manual" ? "manual" : "pdf"}
        initialDraft={examToDraft(detail.exam)}
        confidence={{}}
        parserWarnings={[]}
        duplicates={null}
        pdfUrl={null}
        filename={null}
      />
    </>
  );
}
