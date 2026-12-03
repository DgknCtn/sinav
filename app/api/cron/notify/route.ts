import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { withErrorHandling } from "@/lib/auth/api";
import { runScheduled } from "@/lib/notify";
import { hasAdminKey } from "@/lib/supabase/admin";

export const maxDuration = 60;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || secret.length < 32) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Saat başı Supabase pg_cron'dan çağrılır (bkz. migration): kurum portalından otomatik
 * çekme, haftalık özet ve plan hatırlatması; vadesi gelen bildirimleri gönderir/yeniden dener.
 */
export const POST = withErrorHandling("cron_notify", async (request: NextRequest) => {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Senkron ve kuyruk yönetici anahtarı ister; Web Push yoksa bildirimler "kayıtlı cihaz yok" diye atlanır
  if (!hasAdminKey()) return NextResponse.json({ skipped: "not_configured" });
  return NextResponse.json(await runScheduled());
});
