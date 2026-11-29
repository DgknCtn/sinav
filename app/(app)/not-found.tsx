import Link from "next/link";
import { SearchXIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchXIcon}
      title="Kayıt bulunamadı"
      description="Aradığınız sınav veya sayfa yok ya da bu hesaba ait değil."
      action={
        <Link href="/exams" className={buttonVariants()}>
          Sınavlarıma dön
        </Link>
      }
    />
  );
}
