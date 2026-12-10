import { namesLikelySame } from "@/lib/parser/edesis";
import type { SourceExam } from "./types";

/** Bir çalışmada en fazla bu kadar karne işlenir (Vercel ücretsiz katmanı: 60 sn). */
export const MAX_IMPORTS_PER_RUN = 4;
/** Sonucu yayımlanmamış sınav bu kadar gün sonra hâlâ karnesizse bir daha sorulmaz. */
export const REPORT_WAIT_DAYS = 21;
/** Günlük kontrol saatleri (Türkiye saati): sonuç gün içinde açıklanırsa erken gelsin. */
export const SYNC_HOURS = [12, 16, 20] as const;

export type KnownExam = { exam_date: string; exam_type: string; exam_name: string };

export type SyncPlan = {
  /** İndirilip "onay bekliyor" kuyruğuna alınacaklar (eskiden yeniye) */
  importNow: SourceExam[];
  /** Uygulamada zaten kayıtlı ya da onay bekleyen: yalnızca işaretlenir */
  existing: SourceExam[];
  /** Uzun süredir karnesi çıkmıyor: bir daha sorulmaz (senkron karar verir) */
  noReport: SourceExam[];
  /** Bu çalışmaya sığmayanlar: sonraki saatte devam */
  backlog: number;
};

/**
 * Kaynaktaki sınavlardan bu çalışmada ne yapılacağını belirler (saf fonksiyon).
 * Daha önce işlenenler atlanır; aynı tarih + tür + benzer ad uygulamada varsa yeniden
 * içe aktarılmaz; karnesi henüz yayımlanmamış sınav sonraki günlerde tekrar denenir.
 */
export function planSync(exams: SourceExam[], seen: Set<string>, known: KnownExam[], today: string, max = MAX_IMPORTS_PER_RUN): SyncPlan {
  const plan: SyncPlan = { importNow: [], existing: [], noReport: [], backlog: 0 };
  const fresh = exams
    .filter((e) => e.type && !seen.has(e.externalId))
    .sort((a, b) => a.date.localeCompare(b.date) || a.externalId.localeCompare(b.externalId));
  for (const e of fresh) {
    if (known.some((k) => k.exam_date === e.date && k.exam_type === e.type && namesLikelySame(k.exam_name, e.name))) {
      plan.existing.push(e);
    } else if (plan.importNow.length < max) {
      plan.importNow.push(e);
    } else {
      plan.backlog++;
    }
  }
  return plan;
}

/** Karnesi hâlâ çıkmayan sınav bu kadar eskiyse bırakılır. */
export function reportWaitExpired(examDate: string, today: string) {
  return daysBetween(examDate, today) > REPORT_WAIT_DAYS;
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * Saat başı tetikleyicide senkron gerekli mi: hiç çalışmadıysa, iş kaldıysa ya da son
 * çalışmadan sonra bir kontrol saati (12.00, 16.00, 20.00) geçtiyse. "Şimdi kontrol et"
 * sonraki kontrol saatini engellemez. Kimlik hatasında beklenir.
 */
export function isSyncDue(
  c: { status: string; last_run_at: string | null; has_backlog: boolean },
  now: { date: string; hour: number },
  lastRun: { date: string; hour: number } | null,
): boolean {
  if (c.status === "auth_failed") return false;
  if (!c.last_run_at || !lastRun) return true;
  if (c.has_backlog) return true;
  const slot = lastSlot(now);
  if (!slot) return false;
  // Son çalışma, geçilen son kontrol saatinden önceyse
  return lastRun.date < slot.date || (lastRun.date === slot.date && lastRun.hour < slot.hour);
}

/** Şu ana kadar bugün geçilen son kontrol saati; henüz yoksa null (dünün son saati sayılmaz) */
function lastSlot(now: { date: string; hour: number }) {
  const passed = SYNC_HOURS.filter((h) => h <= now.hour);
  return passed.length ? { date: now.date, hour: passed[passed.length - 1] } : null;
}
