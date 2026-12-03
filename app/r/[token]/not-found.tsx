import { Link2OffIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";

export default function SharedReportNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-16">
      <EmptyState
        className="w-full"
        icon={Link2OffIcon}
        title="Bu bağlantı açılamıyor"
        description="Bağlantının süresi dolmuş, iptal edilmiş ya da adres eksik kopyalanmış olabilir. Paylaşan kişiden yeni bir bağlantı isteyin."
      />
    </main>
  );
}
