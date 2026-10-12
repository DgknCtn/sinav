import Link from "next/link";
import { SearchXIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center">
      <SearchXIcon className="mb-4 size-10 text-muted-foreground" aria-hidden />
      <h2 className="text-lg font-medium">Kayıt bulunamadı</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">Aradığınız sınav veya sayfa yok ya da bu hesaba ait değil.</p>
      <Link href="/exams" className={buttonVariants({ className: "mt-6" })}>Sınavlarıma dön</Link>
    </div>
  );
}
