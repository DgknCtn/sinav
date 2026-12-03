import "server-only";
import webpush from "web-push";
import type { NotifyPayload } from "./events";

export type PushSubscriptionRow = { id: string; endpoint: string; p256dh: string; auth: string };
export type PushResult = "ok" | "gone" | "error";

let configured = false;

export function webPushConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim());
}

function configure() {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT?.trim() || "mailto:bildirim@sinav-takip.local",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.trim(),
    process.env.VAPID_PRIVATE_KEY!.trim(),
  );
  configured = true;
}

/**
 * Tek cihaza gönderir. İçerik uçtan uca şifrelenir; push servisi (Google/Apple/Mozilla)
 * metni göremez. 404/410: abonelik artık geçersiz, silinmeli.
 */
export async function sendWebPush(sub: PushSubscriptionRow, payload: NotifyPayload): Promise<{ result: PushResult; error?: string }> {
  configure();
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), {
      TTL: 60 * 60 * 24,
      urgency: "normal",
      topic: payload.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined,
    });
    return { result: "ok" };
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) return { result: "gone" };
    return { result: "error", error: `push ${status ?? "?"}: ${(e as Error).message}`.slice(0, 500) };
  }
}
