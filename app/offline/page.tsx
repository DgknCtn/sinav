import type { Metadata } from "next";
import { WifiOffIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";

export const metadata: Metadata = { title: "Bağlantı yok" };

/** Service worker'ın çevrimdışı yedeği; oturum gerektirmez ve önceden hazırlanır. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-16">
      <EmptyState
        className="w-full"
        icon={WifiOffIcon}
        title="İnternet bağlantısı yok"
        description="Bağlantı gelince sayfa yeniden açılır. Daha önce açtığın Özet ekranı bu cihazda kayıtlıysa ona dönebilirsin."
        action={
          // Tam sayfa isteği: service worker önbellekteki özeti sunabilsin (istemci geçişi çevrimdışı başarısız olur)
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href="/" className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
            Özete dön
          </a>
        }
      />
    </main>
  );
}
