/**
 * YKS tarihi. ÖSYM takvimi her yıl ayrı açıklanır; kullanıcı profilde tarihi girdiyse o
 * kullanılır, girmediyse sınav yılının Haziran ayının üçüncü cumartesisi *tahmin* olarak
 * gösterilir (YKS son yıllarda Haziran'ın ikinci yarısındaki hafta sonunda yapılıyor).
 */
export type YksDate = { date: string; estimated: boolean };

export function estimatedYksDate(year: number): string {
  const firstOfJune = new Date(Date.UTC(year, 5, 1));
  const firstSaturday = 1 + ((6 - firstOfJune.getUTCDay() + 7) % 7);
  return `${year}-06-${String(firstSaturday + 14).padStart(2, "0")}`;
}

/** Profildeki tarih → yoksa sınav yılı → yoksa bugünden sonraki ilk tahmin. */
export function resolveYksDate(profile: { yks_date?: string | null; exam_year?: number | null }, today: string): YksDate {
  if (profile.yks_date) return { date: profile.yks_date, estimated: false };
  const thisYear = Number(today.slice(0, 4));
  const year = profile.exam_year ?? thisYear;
  const guess = estimatedYksDate(year);
  if (profile.exam_year || guess >= today) return { date: guess, estimated: true };
  return { date: estimatedYksDate(thisYear + 1), estimated: true };
}

/** İki ISO tarih arasındaki gün farkı (saat dilimi etkisiz). */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** ISO haftasının pazartesi günü. */
export function weekStart(iso: string): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
  const dow = (d.getUTCDay() + 6) % 7; // pazartesi = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
