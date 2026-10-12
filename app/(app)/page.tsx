import Link from "next/link";
import { FileUpIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { requireProfile } from "@/lib/auth/session";

export default async function DashboardPage() {
  const { supabase, profile } = await requireProfile();
  const { count } = await supabase
    .from("exams")
    .select("id", { count: "exact", head: true })
    .eq("student_profile_id", profile.id)
    .eq("import_status", "verified");

  return (
    <>
      <PageHeader title="Genel Bakış" description="TYT ve AYT performansının özeti." />
      {!count ? (
        <EmptyState
          icon={FileUpIcon}
          title="Henüz sınav kaydetmedin"
          description="İlk Edesis PDF'ini yükleyerek performans geçmişini oluşturmaya başlayabilirsin."
          action={
            <Link href="/import" className={buttonVariants()}>
              Yeni Sınav Ekle
            </Link>
          }
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          {count} doğrulanmış sınav kayıtlı. Grafikler Aşama 4’te eklenecek.
        </p>
      )}
    </>
  );
}
