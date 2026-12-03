import { createClient } from "@supabase/supabase-js";
import { buildCalendar, type CalendarEvent } from "@/lib/calendar/ics";
import { resolveYksDate } from "@/lib/domain/yks-calendar";
import { todayInIstanbul } from "@/lib/parser/validate";
import { hashShareToken, isShareToken } from "@/lib/share/token";
import { getSiteUrl, getSupabaseEnv } from "@/lib/supabase/env";
import { logError } from "@/lib/telemetry";

/**
 * Telefon takvimlerinin abone olduğu deneme takvimi: GET /api/calendar/<anahtar>.ics
 * Oturum yoktur; anahtar geçersiz/iptal edilmişse 404. Yanıt yalnızca tarih, tür ve ad içerir.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const token = file.replace(/\.ics$/, "");
  if (!isShareToken(token)) return new Response("Bulunamadı", { status: 404 });

  const { url, key } = getSupabaseEnv();
  const anon = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await anon.rpc("get_calendar_feed", { p_token_hash: hashShareToken(token) });
  if (error) {
    logError("calendar_feed_failed", error);
    return new Response("Takvim şu anda okunamıyor", { status: 503 });
  }
  if (!data) return new Response("Bulunamadı", { status: 404 });

  const feed = data as { yks_date: string | null; exam_year: number | null; events: CalendarEvent[] };
  const ics = buildCalendar({
    events: feed.events,
    yks: resolveYksDate({ yks_date: feed.yks_date, exam_year: feed.exam_year }, todayInIstanbul()),
    appUrl: getSiteUrl(),
  });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="sinav-takip-denemeler.ics"',
      // Takvim uygulamaları birkaç saatte bir yeniden çeker; ara depolarda saklanmaz
      "Cache-Control": "private, max-age=900",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
}
