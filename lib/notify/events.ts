import { formatMinutes } from "@/lib/analytics/study-log";
import { formatInt, formatNet } from "@/lib/domain/numbers";

export const NOTIFY_EVENTS = [
  { key: "result_saved", label: "Yeni deneme sonucu kaydedildi" },
  { key: "weekly_summary", label: "Haftalık özet (Pazar akşamı)" },
  { key: "record", label: "Rekor ya da hedefe ulaşma" },
  { key: "drop", label: "Üst üste düşüş (yumuşak hatırlatma)" },
  { key: "plan_behind", label: "Haftalık planın gerisinde kalma (Perşembe)" },
  { key: "import_ready", label: "Kurum portalından yeni sonuç geldi (onay bekliyor)" },
] as const;

export type NotifyEvent = (typeof NOTIFY_EVENTS)[number]["key"] | "sync_failed" | "test";

/** Bildirim içeriği: kısa metin ve uygulamadaki bağlantı. Kişisel ayrıntı (ad, numara) içermez. */
export type NotifyPayload = { title: string; body: string; url: string; tag: string };

const signed = (n: number) => `${n > 0 ? "▲" : n < 0 ? "▼" : "="} ${formatNet(Math.abs(n))}`;

export function resultSavedPayload(e: {
  id: string;
  type: string;
  net: number | null;
  netChange: number | null;
  rank: number | null;
  rankChange: number | null;
}): NotifyPayload {
  const parts = [`${formatNet(e.net)} net`];
  if (e.netChange != null) parts.push(`öncekine göre ${signed(e.netChange)}`);
  if (e.rank != null) parts.push(`${formatInt(e.rank)}. sıra${e.rankChange ? ` (${e.rankChange > 0 ? "▲" : "▼"} ${formatInt(Math.abs(e.rankChange))})` : ""}`);
  return { title: `Yeni ${e.type} sonucu`, body: parts.join(", "), url: `/exams/${e.id}`, tag: `result-${e.id}` };
}

export function recordPayload(type: string, net: number, examId: string): NotifyPayload {
  return { title: `${type} rekoru`, body: `${formatNet(net)} net ile şimdiye kadarki en iyi ${type} sonucu. Tebrikler!`, url: `/exams/${examId}`, tag: `record-${examId}` };
}

export function dropPayload(type: string): NotifyPayload {
  return {
    title: `${type} netinde küçük bir düşüş`,
    body: "Son denemelerde net biraz geriledi; bu çok olağan. Hangi konuların etkilediğine birlikte bakalım.",
    url: "/analiz/konular",
    tag: `drop-${type}`,
  };
}

export function weeklySummaryPayload(s: {
  exams: number;
  tytNet: number | null;
  aytNet: number | null;
  planDone: number;
  planTotal: number;
  studyMinutes?: number;
}): NotifyPayload {
  const parts: string[] = [];
  parts.push(s.exams ? `Bu hafta ${s.exams} deneme` : "Bu hafta deneme yok");
  if (s.tytNet != null) parts.push(`TYT ${formatNet(s.tytNet)}`);
  if (s.aytNet != null) parts.push(`AYT ${formatNet(s.aytNet)}`);
  if (s.planTotal) parts.push(`plan ${s.planDone}/${s.planTotal}`);
  if (s.studyMinutes) parts.push(`çalışma ${formatMinutes(s.studyMinutes)}`);
  return { title: "Haftalık özet", body: parts.join(", ") + ".", url: "/", tag: "weekly" };
}

export function planBehindPayload(done: number, total: number): NotifyPayload {
  return {
    title: "Bu haftanın planı",
    body: `${total} görevden ${done} tanesi tamamlandı. Hafta sonuna kadar birkaçını bitirmek için iyi bir zaman.`,
    url: "/plan",
    tag: "plan",
  };
}

export const TEST_PAYLOAD: NotifyPayload = { title: "Sınav Takip", body: "Bildirimler bu cihazda çalışıyor.", url: "/settings", tag: "test" };

export function importReadyPayload(importIds: string[]): NotifyPayload {
  const n = importIds.length;
  return {
    title: n === 1 ? "Yeni deneme sonucu geldi" : `${n} yeni deneme sonucu geldi`,
    body: "Kurum portalından alındı. Değerleri kontrol edip kaydedin; onaylanmadan hiçbir şey kaydedilmez.",
    url: n === 1 ? `/import/${importIds[0]}` : "/import",
    tag: `import-${importIds[0]}`,
  };
}

export function syncFailedPayload(): NotifyPayload {
  return {
    title: "Kurum portalına bağlanılamadı",
    body: "Kullanıcı adı ya da parola kabul edilmedi. Otomatik çekme durduruldu; Ayarlar'dan bilgileri güncelleyin.",
    url: "/settings",
    tag: "sync-failed",
  };
}
