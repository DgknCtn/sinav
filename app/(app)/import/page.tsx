import type { Metadata } from "next";
import { FileUpIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";

export const metadata: Metadata = { title: "Yeni Sınav Ekle" };

export default function Page() {
  return (
    <>
      <PageHeader title="Yeni Sınav Ekle" />
      <EmptyState icon={FileUpIcon} title="Hazırlanıyor" description="PDF yükleme ve doğrulama ekranı Aşama 3'te eklenecek." />
    </>
  );
}
