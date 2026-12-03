import { NextResponse } from "next/server";
import { getApiContext, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { notificationsReady, sendTestNotification } from "@/lib/notify";

/** Ayarlar'daki "Deneme bildirimi gönder": hesaptaki tüm kayıtlı cihazlara. */
export const POST = withErrorHandling("push_test", async () => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  if (!notificationsReady()) {
    return NextResponse.json({ error: "not_configured", message: "Bildirim altyapısı bu sunucuda henüz kurulmadı." }, { status: 503 });
  }
  const r = await sendTestNotification(ctx.profileId);
  return NextResponse.json({ sent: r.sent, skipped: r.skipped, retry: r.retry, failed: r.failed });
});
