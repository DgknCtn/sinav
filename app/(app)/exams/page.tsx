import type { Metadata } from "next";
import { ListIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";

export const metadata: Metadata = { title: "Sınavlarım" };

export default function Page() {
  return (
    <>
      <PageHeader title="Sınavlarım" />
      <EmptyState icon={ListIcon} title="Hazırlanıyor" description="Sınav geçmişi tablosu ve filtreler bir sonraki aşamalarda eklenecek." />
    </>
  );
}
