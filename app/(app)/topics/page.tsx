import type { Metadata } from "next";
import { ListChecksIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";

export const metadata: Metadata = { title: "Konular" };

export default function Page() {
  return (
    <>
      <PageHeader title="Konular" />
      <EmptyState icon={ListChecksIcon} title="Hazırlanıyor" description="Soru bazlı konu analizi ve tekrar listesi Aşama 5'te eklenecek." />
    </>
  );
}
