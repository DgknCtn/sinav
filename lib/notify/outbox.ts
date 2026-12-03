import "server-only";
import { logError } from "@/lib/telemetry";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { NotifyPayload } from "./events";
import type { Pending } from "./detect";
import { isQuiet, msUntilQuietEnds } from "./quiet";
import { sendWebPush, type PushSubscriptionRow } from "./webpush";

type Admin = ReturnType<typeof createAdminClient>;

export const MAX_ATTEMPTS = 5;
/** Veritabanı ile sunucu saati arasındaki küçük farkta yeni eklenen satır "vadesi gelmemiş" sayılmasın. */
const CLOCK_SKEW_MS = 60_000;
/** Üstlenilen satır bu süre içinde sonuçlanmazsa (ör. işlem yarıda kesildi) tekrar denenebilir. */
const LEASE_MS = 10 * 60_000;
/** Yeniden deneme beklemesi: 5 dk, 10 dk, 20 dk, 40 dk… */
export function backoffMs(attempts: number) {
  return 5 * 60_000 * 2 ** Math.max(0, attempts - 1);
}

/** Aynı anahtarlı bildirim zaten kuyruktaysa yenisi eklenmez (idempotent). */
export async function enqueue(admin: Admin, profileId: string, items: Pending[]) {
  if (!items.length) return;
  const { error } = await admin.from("notification_outbox").upsert(
    items.map((i) => ({ student_profile_id: profileId, event: i.event, idempotency_key: i.key, payload: i.payload })),
    { onConflict: "student_profile_id,idempotency_key", ignoreDuplicates: true },
  );
  if (error) throw new Error(`outbox enqueue: ${error.message}`);
}

type OutboxRow = {
  id: string;
  next_attempt_at: string;
  student_profile_id: string;
  event: string;
  payload: NotifyPayload;
  attempts: number;
};

type Prefs = { events: Record<string, boolean>; quiet_start: string; quiet_end: string };
const DEFAULT_PREFS: Prefs = { events: {}, quiet_start: "22:00", quiet_end: "08:00" };

export type DrainSummary = { sent: number; deferred: number; skipped: number; failed: number; retry: number };

/**
 * Vadesi gelmiş bildirimleri gönderir. Kapalı olay → atlanır; sessiz saat → bitimine
 * ertelenir; hata → artan beklemeyle yeniden denenir, MAX_ATTEMPTS sonra "failed".
 */
export async function drain(admin: Admin, opts: { profileId?: string; now?: Date } = {}): Promise<DrainSummary> {
  const now = opts.now ?? new Date();
  const summary: DrainSummary = { sent: 0, deferred: 0, skipped: 0, failed: 0, retry: 0 };

  let q = admin
    .from("notification_outbox")
    .select("id, student_profile_id, event, payload, attempts, next_attempt_at")
    .eq("status", "pending")
    .lte("next_attempt_at", new Date(now.getTime() + CLOCK_SKEW_MS).toISOString())
    .order("created_at")
    .limit(100);
  if (opts.profileId) q = q.eq("student_profile_id", opts.profileId);
  const { data: rows, error } = await q;
  if (error) throw new Error(`outbox read: ${error.message}`);
  if (!rows?.length) return summary;

  const profileIds = [...new Set(rows.map((r) => r.student_profile_id))];
  const [{ data: profiles }, { data: prefs }] = await Promise.all([
    admin.from("student_profiles").select("id, owner_user_id").in("id", profileIds),
    admin.from("notification_prefs").select("student_profile_id, events, quiet_start, quiet_end").in("student_profile_id", profileIds),
  ]);
  const ownerOf = new Map((profiles ?? []).map((p) => [p.id as string, p.owner_user_id as string]));
  const prefsOf = new Map((prefs ?? []).map((p) => [p.student_profile_id as string, p as Prefs]));
  const owners = [...new Set(ownerOf.values())];
  const { data: subs } = owners.length
    ? await admin.from("push_subscriptions").select("id, owner_user_id, endpoint, p256dh, auth").in("owner_user_id", owners)
    : { data: [] };
  const subsOf = new Map<string, PushSubscriptionRow[]>();
  for (const s of subs ?? []) subsOf.set(s.owner_user_id, [...(subsOf.get(s.owner_user_id) ?? []), s]);

  for (const row of rows as OutboxRow[]) {
    // Aynı anda çalışan iki gönderim (art arda kayıt + saat başı tetikleyici) aynı satırı
    // iki kez göndermesin: satırı okunduğu hâliyle koşullu güncelleyen üstlenir.
    const { data: claimed } = await admin
      .from("notification_outbox")
      .update({ next_attempt_at: new Date(now.getTime() + LEASE_MS).toISOString() })
      .eq("id", row.id)
      .eq("status", "pending")
      .eq("next_attempt_at", row.next_attempt_at)
      .select("id");
    if (!claimed?.length) continue;

    const p = prefsOf.get(row.student_profile_id) ?? DEFAULT_PREFS;
    const devices = subsOf.get(ownerOf.get(row.student_profile_id) ?? "") ?? [];

    if ((row.event !== "test" && p.events[row.event] === false) || !devices.length) {
      await mark(admin, row.id, { status: "skipped", last_error: devices.length ? "olay kapalı" : "kayıtlı cihaz yok" });
      summary.skipped++;
      continue;
    }
    if (row.event !== "test" && isQuiet(now, p.quiet_start, p.quiet_end)) {
      await mark(admin, row.id, { next_attempt_at: new Date(now.getTime() + msUntilQuietEnds(now, p.quiet_end)).toISOString() });
      summary.deferred++;
      continue;
    }

    const results = await Promise.all(devices.map(async (d) => ({ d, r: await sendWebPush(d, row.payload) })));
    const gone = results.filter((x) => x.r.result === "gone").map((x) => x.d.id);
    if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
    const okIds = results.filter((x) => x.r.result === "ok").map((x) => x.d.id);
    if (okIds.length) await admin.from("push_subscriptions").update({ last_success_at: now.toISOString() }).in("id", okIds);

    if (okIds.length) {
      await mark(admin, row.id, { status: "sent", sent_at: now.toISOString(), attempts: row.attempts + 1, last_error: null });
      summary.sent++;
      continue;
    }
    const attempts = row.attempts + 1;
    const lastError = results.find((x) => x.r.error)?.r.error ?? "geçerli cihaz kalmadı";
    if (attempts >= MAX_ATTEMPTS || results.every((x) => x.r.result === "gone")) {
      await mark(admin, row.id, { status: "failed", attempts, last_error: lastError });
      summary.failed++;
    } else {
      await mark(admin, row.id, { attempts, last_error: lastError, next_attempt_at: new Date(now.getTime() + backoffMs(attempts)).toISOString() });
      summary.retry++;
    }
  }
  return summary;
}

async function mark(admin: Admin, id: string, patch: Record<string, unknown>) {
  const { error } = await admin.from("notification_outbox").update(patch).eq("id", id);
  if (error) logError("notify_outbox_update_failed", error);
}
