import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SharedReport } from "@/components/share/shared-report";
import { todayInIstanbul } from "@/lib/parser/validate";
import { loadSharedReport } from "@/lib/share/report";

/**
 * Bilerek bekleten (blocking) rota: veri tek bir veritabanı çağrısı, ayrı yükleniyor ekranı
 * gerekmiyor. Geçersiz bağlantıda içerik "bulunamadı" ekranı olur ve noindex eklenir; kök
 * yerleşim akışla gönderildiğinden üretimde HTTP durumu 200 kalabilir (veri yine gösterilmez).
 */
export const instant = false;

export const metadata: Metadata = {
  title: "Paylaşılan rapor",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Süreli, salt okunur paylaşım; oturum gerektirmez. Geçersiz/iptal/süresi dolmuş → "bulunamadı". */
export default async function SharedReportPage({ params }: PageProps<"/r/[token]">) {
  await connection();
  const { token } = await params;
  const data = await loadSharedReport(token);
  if (!data) notFound();
  return <SharedReport data={data} today={todayInIstanbul()} />;
}
