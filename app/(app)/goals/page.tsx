import type { Metadata } from "next";
import { TargetIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";

export const metadata: Metadata = { title: "Hedefler" };

export default function Page() {
  return (
    <>
      <PageHeader title="Hedefler" />
      <EmptyState icon={TargetIcon} title="Hazırlanıyor" description="Hedef üniversite, bölüm ve sıralama yönetimi Aşama 5'te eklenecek." />
    </>
  );
}
