import type { Metadata } from "next";
import { BookOpenIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";

export const metadata: Metadata = { title: "Ders Analizi" };

export default function Page() {
  return (
    <>
      <PageHeader title="Ders Analizi" />
      <EmptyState icon={BookOpenIcon} title="Hazırlanıyor" description="Ders bazlı net eğilimleri, ilk sınavlar kaydedildikten sonra burada görünecek." />
    </>
  );
}
