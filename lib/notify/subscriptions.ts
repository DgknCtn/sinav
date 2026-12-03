import { z } from "zod";

/** Tarayıcının PushSubscription.toJSON() çıktısı (ve isteğe bağlı cihaz adı). */
export const subscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
  label: z.string().trim().max(120).optional(),
});

export const unsubscribeSchema = z.object({ endpoint: z.url({ protocol: /^https$/ }).max(2000) });

/** User-Agent'tan kısa ve kişisel olmayan bir cihaz adı ("Android · Chrome"). */
export function deviceLabel(ua: string | null): string {
  if (!ua) return "Bilinmeyen cihaz";
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Cihaz";
  const browser = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Tarayıcı";
  return `${os} · ${browser}`;
}
