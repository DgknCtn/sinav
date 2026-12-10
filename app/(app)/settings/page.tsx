import type { Metadata } from "next";
import Link from "next/link";
import { ActivityIcon, FileJsonIcon, LogOutIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { ReportDownload } from "@/components/report/report-download";
import { ShareLinks } from "@/components/report/share-links";
import { isActive, listShares } from "@/lib/share/service";
import { DeleteAllDataForm, ProfileForm } from "@/components/settings/settings-forms";
import { NotificationSettings } from "@/components/settings/notification-settings";
import { SourceSettings, type SourceConnectionView } from "@/components/settings/source-settings";
import { signOutEverywhere } from "@/lib/auth/actions";
import { requireProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Ayarlar" };
// "Şimdi kontrol et": portal + birkaç karne indirme ve ayrıştırma
export const maxDuration = 60;

export default async function SettingsPage() {
  const { supabase, profile, email } = await requireProfile();
  const [{ count: examCount }, { count: docCount }, { data: prefs }, { data: devices }, shares, { data: source }] = await Promise.all([
    supabase.from("exams").select("id", { count: "exact", head: true }).eq("student_profile_id", profile.id),
    supabase.from("uploaded_documents").select("id", { count: "exact", head: true }).eq("student_profile_id", profile.id),
    supabase.from("notification_prefs").select("events, quiet_start, quiet_end").eq("student_profile_id", profile.id).maybeSingle(),
    supabase.from("push_subscriptions").select("id, device_label, created_at, last_success_at").order("created_at"),
    listShares({ supabase, profileId: profile.id }),
    supabase
      .from("source_connections")
      .select("id, tenancy, username_hint, status, last_run_at, last_success_at, last_error, last_found")
      .eq("student_profile_id", profile.id)
      .maybeSingle(),
  ]);
  const now = new Date();

  return (
    <>
      <PageHeader
        title="Ayarlar"
        description={email ? `Oturum: ${email}` : undefined}
        actions={
          <Link href="/settings/durum" className={buttonVariants({ variant: "outline" })}>
            <ActivityIcon aria-hidden /> Sistem durumu
          </Link>
        }
      />
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Öğrenci profili</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfileForm profile={profile} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Kurum portalından otomatik çekme</CardTitle>
            <CardDescription>
              Sinavza (Edesis) öğrenci hesabı bağlanırsa yeni deneme karneleri her gün 12.00, 16.00 ve 20.00&apos;de kontrol edilir ve
              &quot;Onay bekleyenler&quot; listesine düşer; siz kontrol edip kaydetmeden hiçbir sonuç kaydedilmez. Parola şifreli
              saklanır, uygulamada bir daha gösterilmez; bağlantıyı kaldırınca silinir.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SourceSettings connection={(source as SourceConnectionView | null) ?? null} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bildirimler</CardTitle>
            <CardDescription>
              Yeni sonuç, haftalık özet ve plan hatırlatmaları telefona gelsin. Hesaba giren her aile üyesi kendi cihazında
              açabilir. Bildirimde ad ya da numara bulunmaz; ayrıntı uygulamada açılır.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NotificationSettings
              prefs={prefs ?? { events: {}, quiet_start: "22:00", quiet_end: "08:00" }}
              devices={devices ?? []}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Görünüm</CardTitle>
            <CardDescription>Uygulamanın açık, koyu ya da cihaz ayarına göre görünmesini seçin.</CardDescription>
          </CardHeader>
          <CardContent>
            <ThemeToggle className="w-full sm:w-auto" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Veli raporu</CardTitle>
            <CardDescription>
              Seçilen dönemin net eğilimi, denemeler, öncelikli konular, hedef durumu ve çalışma planı tek sayfalık PDF olarak
              hazırlanır. Yazdırılabilir ve paylaşılabilir.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <ReportDownload />
              <div className="space-y-2 border-t pt-4">
                <h3 className="text-sm font-semibold">Bağlantıyla paylaş</h3>
                <p className="text-sm text-muted-foreground">
                  Öğretmene ya da aile büyüklerine WhatsApp&apos;tan gönderilebilen, giriş gerektirmeyen salt okunur sayfa. Yalnızca
                  öğrencinin ilk adı görünür; süre dolunca ya da iptal edince kapanır.
                </p>
                <ShareLinks active={shares.filter((s) => isActive(s, now))} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Veri ve gizlilik</CardTitle>
            <CardDescription>
              {examCount ?? 0} sınav kaydı ve {docCount ?? 0} PDF dosyası saklanıyor.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>Veriler yalnızca bu hesapla görüntülenebilir; herkese açık profil veya paylaşım yoktur.</li>
              <li>PDF dosyaları özel depolamada tutulur ve yalnızca 60 saniyelik imzalı bağlantılarla indirilir.</li>
              <li>PDF içeriği yalnızca bu uygulamanın sunucusunda okunur; üçüncü taraf servislere gönderilmez.</li>
              <li>
                İçe aktarma sırasında oluşan ara ayrıştırma sonuçları 30 gün sonra otomatik silinir; 30 gün içinde onaylanmayan
                yüklemeler PDF&apos;leriyle birlikte iptal edilir.
              </li>
              <li>Bir sınavı silerken ilişkili PDF&apos;in de silinip silinmeyeceğini seçebilirsiniz.</li>
              <li>Uygulama kayıtlarında PDF metni, parola veya öğrenci adı tutulmaz.</li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <a href="/api/export" className={buttonVariants({ variant: "outline" })}>
                <FileJsonIcon aria-hidden /> Tüm verilerimi indir (JSON)
              </a>
              <form action={signOutEverywhere}>
                <button type="submit" className={buttonVariants({ variant: "outline" })}>
                  <LogOutIcon aria-hidden /> Tüm cihazlardan çıkış yap
                </button>
              </form>
            </div>
            <p className="text-xs text-muted-foreground">
              Telefon kaybolursa ya da hesap başka bir cihazda açık kaldıysa bu düğme tüm oturumları kapatır.
            </p>
          </CardContent>
        </Card>

        <Card className="ring-destructive/30">
          <CardHeader>
            <CardTitle className="text-destructive">Tüm verileri sil</CardTitle>
            <CardDescription>
              Profil, sınavlar, ders ve soru sonuçları, konular, hedefler, öneriler, içe aktarma kayıtları ve tüm PDF dosyaları
              kalıcı olarak silinir. Bu işlem geri alınamaz. Giriş hesabının kendisinin kapatılması için yöneticinin Supabase
              panelinden kullanıcıyı silmesi gerekir (bkz. docs/veri-yonetimi.md).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteAllDataForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
