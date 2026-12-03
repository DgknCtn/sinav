import { namesLikelySame } from "@/lib/parser/edesis";
import type { SourceExam } from "./types";

/** Bir çalışmada en fazla bu kadar karne işlenir (Vercel ücretsiz katmanı: 60 sn). */
export const MAX_IMPORTS_PER_RUN = 4;
/** Sonucu yayımlanmamış sınav bu kadar gün sonra hâlâ karnesizse bir daha sorulmaz. */
export const REPORT_WAIT_DAYS = 21;
/** Günlük senkron saati (Türkiye saati). */
export const SYNC_HOUR = 20;

export type KnownExam = { exam_date: string; exam_type: string; exam_name: string };

export type SyncPlan = {
  /** İndirilip "onay bekliyor" kuyruğuna alınacaklar (eskiden yeniye) */
  importNow: SourceExam[];
  /** Uygulamada zaten kayıtlı ya da onay bekleyen: yalnızca işaretlenir */
  existing: SourceExam[];
  /** Uzun süredir karnesi yok: bir daha sorulmaz */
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
    } else if (!e.reportUrl) {
      if (daysBetween(e.date, today) > REPORT_WAIT_DAYS) plan.noReport.push(e);
    } else if (plan.importNow.length < max) {
      plan.importNow.push(e);
    } else {
      plan.backlog++;
    }
  }
  return plan;
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * Saat başı tetikleyicide senkron gerekli mi: hiç çalışmadıysa, bugün 20.00'den sonra
 * henüz çalışmadıysa ya da önceki çalışmada iş kaldıysa. Kimlik hatasında beklenir.
 */
export function isSyncDue(
  c: { status: string; last_run_at: string | null; has_backlog: boolean },
  now: { date: string; hour: number },
  lastRunDate: string | null,
): boolean {
  if (c.status === "auth_failed") return false;
  if (!c.last_run_at) return true;
  if (c.has_backlog) return true;
  return now.hour >= SYNC_HOUR && lastRunDate !== now.date;
}
