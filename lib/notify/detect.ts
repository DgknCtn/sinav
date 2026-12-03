import type { ExamType } from "@/lib/domain/subjects";
import { addDays, weekStart } from "@/lib/domain/yks-calendar";
import { momentum } from "@/lib/analytics/momentum";
import type { ExamRow } from "@/lib/data/types";
import {
  dropPayload,
  planBehindPayload,
  recordPayload,
  resultSavedPayload,
  weeklySummaryPayload,
  type NotifyEvent,
  type NotifyPayload,
} from "./events";
import { istanbulTime } from "./quiet";

export type Pending = { event: NotifyEvent; key: string; payload: NotifyPayload };

/** Rekor için en az bu kadar önceki deneme gerekir; ilk denemelerde her sonuç "rekor" olurdu. */
const RECORD_MIN_HISTORY = 3;
/** Üst üste bu kadar düşüş "yumuşak hatırlatma" doğurur. */
const DROP_STREAK = 3;

/** Yeni kaydedilen sınav için gönderilecek bildirimler (saf fonksiyon). */
export function examSavedEvents(exams: ExamRow[], examId: string): Pending[] {
  const saved = exams.find((e) => e.id === examId);
  if (!saved || saved.total_net == null) return [];
  const type = saved.exam_type as ExamType;
  const m = momentum(exams, type);
  // Geçmiş tarihli bir deneme eklendiyse karşılaştırma en yeniye göre yapılmaz
  const isLatest = m?.latest.id === examId;

  const out: Pending[] = [
    {
      event: "result_saved",
      key: `result-${examId}`,
      payload: resultSavedPayload({
        id: examId,
        type,
        net: saved.total_net,
        netChange: isLatest ? m!.netChange : null,
        rank: saved.rank_general,
        rankChange: isLatest ? m!.rankChange : null,
      }),
    },
  ];
  if (!isLatest) return out;

  const before = exams.filter((e) => e.exam_type === type && e.id !== examId && e.total_net != null);
  if (before.length >= RECORD_MIN_HISTORY && saved.total_net > Math.max(...before.map((e) => e.total_net!))) {
    out.push({ event: "record", key: `record-${examId}`, payload: recordPayload(type, saved.total_net, examId) });
  }
  const tail = m!.steps.slice(-DROP_STREAK);
  if (tail.length === DROP_STREAK && tail.every((s) => s === "down")) {
    out.push({ event: "drop", key: `drop-${examId}`, payload: dropPayload(type) });
  }
  return out;
}

/** Türkiye saatine göre hafta günü (0 = Pazar) ve tarih. */
function istanbulDay(now: Date) {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(now);
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return { date, weekday, hour: Number(istanbulTime(now).slice(0, 2)) };
}

export type WeekStats = {
  exams: { exam_type: string; exam_date: string; total_net: number | null }[];
  plan: { done: number; total: number };
  /** Haftanın çalışma günlüğü toplamı (dk) */
  studyMinutes?: number;
};

/**
 * Saat başı çalışan zamanlayıcının üreteceği bildirimler. Pazar 20.00'den sonra haftalık
 * özet, Perşembe 19.00'dan sonra (planın yarısı bitmediyse) plan hatırlatması. Anahtar
 * haftaya bağlı olduğundan saat başı tekrar çalışmak ikinci bir bildirim üretmez.
 */
export function scheduledEvents(now: Date, stats: WeekStats): Pending[] {
  const { date, weekday, hour } = istanbulDay(now);
  const week = weekStart(date);
  const out: Pending[] = [];

  if (weekday === 0 && hour >= 20) {
    const inWeek = stats.exams.filter((e) => e.exam_date >= week && e.exam_date <= addDays(week, 6));
    const latestNet = (t: string) => inWeek.filter((e) => e.exam_type === t && e.total_net != null).at(-1)?.total_net ?? null;
    out.push({
      event: "weekly_summary",
      key: `weekly-${week}`,
      payload: weeklySummaryPayload({
        exams: inWeek.length,
        tytNet: latestNet("TYT"),
        aytNet: latestNet("AYT"),
        planDone: stats.plan.done,
        planTotal: stats.plan.total,
        studyMinutes: stats.studyMinutes,
      }),
    });
  }
  if (weekday === 4 && hour >= 19 && stats.plan.total > 0 && stats.plan.done * 2 < stats.plan.total) {
    out.push({ event: "plan_behind", key: `plan-${week}`, payload: planBehindPayload(stats.plan.done, stats.plan.total) });
  }
  return out;
}
