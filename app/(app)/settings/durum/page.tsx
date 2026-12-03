import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangleIcon, CheckCircle2Icon, ChevronLeftIcon, MinusCircleIcon } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth/session";
import { formatDate } from "@/lib/domain/numbers";
import { loadSystemStatus } from "@/lib/status/service";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Sistem durumu" };

type Tone = "ok" | "warn" | "off";
const TONE = {
  ok: { Icon: CheckCircle2Icon, cls: "text-success", label: "Çalışıyor" },
  warn: { Icon: AlertTriangleIcon, cls: "text-destructive", label: "Sorun var" },
  off: { Icon: MinusCircleIcon, cls: "text-muted-foreground", label: "Kurulmadı" },
} as const;

function Row({ tone, title, children }: { tone: Tone; title: string; children?: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <li className="flex gap-3 py-3">
      <t.Icon className={cn("mt-0.5 size-5 shrink-0", t.cls)} aria-hidden />
      <div className="min-w-0 space-y-0.5 text-sm">
        <p className="font-medium">
          {title} <span className="sr-only">: {t.label}</span>
        </p>
        {children ? <div className="text-muted-foreground">{children}</div> : null}
      </div>
    </li>
  );
}

/** "az önce", "3 dk önce", "5 sa önce", "2 gün önce" */
function ago(iso: string, now: Date) {
  const min = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "az önce";
  if (min < 60) return `${min} dk önce`;
  if (min < 48 * 60) return `${Math.round(min / 60)} sa önce`;
  return `${Math.round(min / 1440)} gün önce`;
}

export default async function SystemStatusPage() {
  const { supabase, profile } = await requireProfile();
  const now = new Date();
  const s = await loadSystemStatus({ supabase, profileId: profile.id }, now);
  const missing = s.config.filter((c) => !c.ok);
  const src = s.source as
    | (Record<string, unknown> & {
        status: string;
        last_run_at: string | null;
        last_error: string | null;
        has_backlog: boolean;
        counts: Record<string, number>;
        failures: { note: string | null; exam_date: string | null; exam_type: string | null }[];
      })
    | null;

  return (
    <>
      <Link href="/settings" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeftIcon className="size-4" aria-hidden /> Ayarlar
      </Link>
      <PageHeader title="Sistem durumu" description="Arka planda çalışan işlerin ve kurulumun özeti. Hiçbir gizli değer gösterilmez." />
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Sunucu kurulumu</CardTitle>
            <CardDescription>
              {missing.length ? `${missing.length} ayar eksik; ilgili özellikler kapalı kalır.` : "Tüm ayarlar tanımlı."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="-my-3 divide-y">
              {s.config.map((c) => (
                <Row key={c.key} tone={c.ok ? "ok" : "off"} title={c.label}>
                  {c.ok ? "Tanımlı" : `Eksik. Gerekli olduğu yer: ${c.needed}.`}
                </Row>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Arka plan işleri</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="-my-3 divide-y">
              <Row
                tone={!s.heartbeat ? "off" : s.heartbeat.stale || !s.heartbeat.ok ? "warn" : "ok"}
                title="Saat başı zamanlayıcı"
              >
                {!s.heartbeat
                  ? "Henüz hiç çalışmadı. Sunucu anahtarı ve zamanlayıcı anahtarı tanımlanınca her saat başı çalışır."
                  : `Son çalışma ${ago(s.heartbeat.last_at as string, now)}${s.heartbeat.ok ? "" : " (hatayla bitti)"}${
                      s.heartbeat.stale ? ". 2 saatten uzun süredir çalışmadı." : "."
                    }`}
              </Row>
              <Row
                tone={!src ? "off" : src.status === "active" ? "ok" : "warn"}
                title="Kurum portalından otomatik çekme"
              >
                {!src ? (
                  <>
                    Bağlı değil. <Link href="/settings" className="underline underline-offset-2">Ayarlar&apos;dan bağlanabilirsiniz</Link>.
                  </>
                ) : (
                  <>
                    <p>
                      {src.last_run_at ? `Son kontrol ${ago(src.last_run_at, now)}` : "Henüz kontrol edilmedi"}
                      {src.has_backlog ? "; sıradaki saatte devam edecek" : ""}.
                    </p>
                    <p>
                      Alınan {src.counts.imported} · zaten kayıtlı {src.counts.existing} · karnesiz {src.counts.no_report} · hatalı{" "}
                      {src.counts.failed}
                    </p>
                    {src.last_error ? <p className="text-destructive">{src.last_error}</p> : null}
                    {src.failures.length ? (
                      <ul className="mt-1 list-disc pl-5">
                        {src.failures.map((f, i) => (
                          <li key={i}>
                            {f.exam_type} {f.exam_date ? formatDate(f.exam_date) : ""}: {f.note}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                )}
              </Row>
              <Row
                tone={s.notifications.devices === 0 ? "off" : s.notifications.failed > 0 ? "warn" : "ok"}
                title="Bildirimler"
              >
                <p>
                  {s.notifications.devices} kayıtlı cihaz · son 7 günde {s.notifications.sent} gönderildi, {s.notifications.pending} bekliyor,{" "}
                  {s.notifications.failed} başarısız
                </p>
                {s.notifications.lastError ? <p className="text-destructive">Son hata: {s.notifications.lastError}</p> : null}
              </Row>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>İçe aktarma</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="-my-3 divide-y">
              <Row tone={s.imports.pending ? "warn" : "ok"} title="Onay bekleyen sonuçlar">
                {s.imports.pending ? (
                  <>
                    {s.imports.pending} sonuç kontrolünüzü bekliyor.{" "}
                    <Link href="/import" className="underline underline-offset-2">
                      Listeye git
                    </Link>
                  </>
                ) : (
                  "Bekleyen yok."
                )}
              </Row>
              <Row tone="ok" title="Son içe aktarma">
                {s.imports.last
                  ? `${formatDate(s.imports.last.created_at.slice(0, 10))} · ${
                      s.imports.last.parser_version?.startsWith("edesis") ? `PDF (ayrıştırıcı ${s.imports.last.parser_version})` : "elle giriş"
                    }`
                  : "Henüz yok."}
              </Row>
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
