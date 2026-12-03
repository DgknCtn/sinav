import { addDays } from "@/lib/domain/yks-calendar";

export type StudyLog = {
  id: string;
  log_date: string;
  subject_code: string | null;
  minutes: number;
  questions: number | null;
  correct: number | null;
  note: string | null;
};

/** "6 sa 20 dk", "45 dk", "2 sa" */
export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} dk`;
  return m ? `${h} sa ${m} dk` : `${h} sa`;
}

/** Dar alan için: "45 dk", "1,5 sa" (saat ondalıklı) */
export function shortMinutes(min: number): string {
  if (min < 60) return `${min} dk`;
  return `${(Math.round(min / 6) / 10).toLocaleString("tr-TR")} sa`;
}

/** Bugün (ya da henüz bugün çalışılmadıysa dün) biten, üst üste çalışılan gün sayısı. */
export function studyStreak(logs: StudyLog[], today: string): number {
  const days = new Set(logs.map((l) => l.log_date));
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export type WeekStudy = {
  minutes: number;
  questions: number;
  /** Doğru sayısı girilen soruların doğruluk oranı (0–1); hiç girilmediyse null */
  accuracy: number | null;
  activeDays: number;
  /** Haftanın 7 günü (Pazartesi→Pazar) dakika */
  days: { date: string; minutes: number }[];
  /** Derse göre dakika (çoktan aza); ders seçilmeyenler null kodla */
  subjects: { code: string | null; minutes: number; questions: number }[];
};

/** Pazartesi başlayan haftanın özeti (saf fonksiyon). */
export function weekStudy(logs: StudyLog[], weekStart: string): WeekStudy {
  const end = addDays(weekStart, 6);
  const inWeek = logs.filter((l) => l.log_date >= weekStart && l.log_date <= end);
  const withCorrect = inWeek.filter((l) => l.correct != null && l.questions);
  const answered = withCorrect.reduce((a, l) => a + l.questions!, 0);
  const bySubject = new Map<string | null, { minutes: number; questions: number }>();
  for (const l of inWeek) {
    const s = bySubject.get(l.subject_code) ?? { minutes: 0, questions: 0 };
    s.minutes += l.minutes;
    s.questions += l.questions ?? 0;
    bySubject.set(l.subject_code, s);
  }
  return {
    minutes: inWeek.reduce((a, l) => a + l.minutes, 0),
    questions: inWeek.reduce((a, l) => a + (l.questions ?? 0), 0),
    accuracy: answered ? withCorrect.reduce((a, l) => a + l.correct!, 0) / answered : null,
    activeDays: new Set(inWeek.map((l) => l.log_date)).size,
    days: Array.from({ length: 7 }, (_, i) => {
      const date = addDays(weekStart, i);
      return { date, minutes: inWeek.filter((l) => l.log_date === date).reduce((a, l) => a + l.minutes, 0) };
    }),
    subjects: [...bySubject.entries()].map(([code, v]) => ({ code, ...v })).sort((a, b) => b.minutes - a.minutes),
  };
}
