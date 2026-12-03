/** Türkiye saatine göre "HH:MM" ve sessiz saat hesapları (saf fonksiyonlar). */
export function istanbulTime(now: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export function isQuiet(now: Date, start: string, end: string): boolean {
  const t = minutes(istanbulTime(now));
  const s = minutes(start);
  const e = minutes(end);
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

/** Sessiz saat bitimine kalan süre (ms): gönderim o ana ertelenir. */
export function msUntilQuietEnds(now: Date, end: string): number {
  const t = minutes(istanbulTime(now));
  let diff = minutes(end) - t;
  if (diff <= 0) diff += 24 * 60;
  return diff * 60_000;
}
