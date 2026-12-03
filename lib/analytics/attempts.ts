import { round2 } from "@/lib/domain/numbers";
import { childrenOf } from "@/lib/domain/subjects";
import { byDateAsc, type ExamWithSubjects } from "./series";

/**
 * Cevaplama dengesi: boş bırakma (süre/soru seçimi) ile yanlış işaretleme (riskli tahmin)
 * arasındaki denge. YKS'de 5 şık var ve 4 yanlış 1 doğruyu götürür: rastgele işaretlemenin
 * beklenen değeri 0,2 − 0,8 × 0,25 = 0; bir şık elenebiliyorsa +0,06 net. Bu yüzden yanlış
 * oranı düşükken çok boş bırakmak net kaybettirir, yüksekken işaretlemek kaybettirir.
 */

/** Karşılaştırma penceresi: son 3 deneme ↔ önceki 3 deneme. */
export const ATTEMPT_WINDOW = 3;
/** Boş oranında anlamlı artış (5 puan). */
const BLANK_RISE = 0.05;
/** Cevaplanan soruların bu kadarı yanlışsa tahminler riskli. */
const RISKY_WRONG = 0.3;
/** Bu kadar boş varken yanlış oranı bunun altındaysa fazla temkinli. */
const CAUTIOUS_BLANK = 0.2;
const CAUTIOUS_WRONG = 0.15;

export type AttemptPoint = {
  id: string;
  date: string;
  name: string;
  questions: number;
  blankRate: number;
  /** Cevaplanan (doğru + yanlış) sorular içinde yanlış oranı */
  wrongRate: number;
  /** Yanlışlar yüzünden kaybedilen net (yanlış / 4) */
  netLost: number;
};

export type AttemptVerdict = "time" | "risky" | "cautious" | "balanced";

export type AttemptBalance = {
  points: AttemptPoint[];
  recent: { blankRate: number; wrongRate: number; netLost: number };
  /** Önceki pencere yoksa null */
  before: { blankRate: number; wrongRate: number } | null;
  verdict: AttemptVerdict;
  subjects: { code: string; blankRate: number; wrongRate: number; questions: number }[];
};

function point(e: ExamWithSubjects): AttemptPoint | null {
  const q = e.question_count;
  const c = e.correct_count;
  const w = e.incorrect_count;
  const b = e.blank_count;
  if (!q || c == null || w == null || b == null) return null;
  return {
    id: e.id,
    date: e.exam_date,
    name: e.exam_name,
    questions: q,
    blankRate: b / q,
    wrongRate: c + w ? w / (c + w) : 0,
    netLost: round2(w / 4),
  };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Pencere ortalaması soru ağırlıklıdır: kısa bir denemenin oranı uzun olanla eşit sayılmaz. */
function windowRates(exams: ExamWithSubjects[]) {
  let q = 0, c = 0, w = 0, b = 0;
  for (const e of exams) {
    q += e.question_count!;
    c += e.correct_count!;
    w += e.incorrect_count!;
    b += e.blank_count!;
  }
  return { blankRate: b / q, wrongRate: c + w ? w / (c + w) : 0 };
}

export function attemptBalance(exams: ExamWithSubjects[], type: string): AttemptBalance | null {
  const list = exams.filter((e) => e.exam_type === type && point(e)).sort(byDateAsc);
  if (list.length < 2) return null;
  const points = list.map((e) => point(e)!);

  const recentExams = list.slice(-ATTEMPT_WINDOW);
  const beforeExams = list.slice(-2 * ATTEMPT_WINDOW, -ATTEMPT_WINDOW);
  const recentRates = windowRates(recentExams);
  // Önceki pencerede en az 2 deneme yoksa eğilim söylenmez
  const before = beforeExams.length >= 2 ? windowRates(beforeExams) : null;

  let verdict: AttemptVerdict = "balanced";
  if (before && recentRates.blankRate - before.blankRate >= BLANK_RISE) verdict = "time";
  else if (recentRates.wrongRate >= RISKY_WRONG) verdict = "risky";
  else if (recentRates.blankRate >= CAUTIOUS_BLANK && recentRates.wrongRate < CAUTIOUS_WRONG) verdict = "cautious";

  // Ders kırılımı: son penceredeki yaprak dersler (grup toplamları hariç)
  const acc = new Map<string, { q: number; c: number; w: number; b: number }>();
  for (const e of recentExams) {
    for (const s of e.subjects) {
      if (childrenOf(s.subject_code).length || !s.question_count || s.correct_count == null || s.incorrect_count == null || s.blank_count == null) continue;
      const a = acc.get(s.subject_code) ?? { q: 0, c: 0, w: 0, b: 0 };
      a.q += s.question_count;
      a.c += s.correct_count;
      a.w += s.incorrect_count;
      a.b += s.blank_count;
      acc.set(s.subject_code, a);
    }
  }
  const subjects = [...acc.entries()].map(([code, a]) => ({
    code,
    questions: a.q,
    blankRate: a.b / a.q,
    wrongRate: a.c + a.w ? a.w / (a.c + a.w) : 0,
  }));

  return {
    points,
    recent: { ...recentRates, netLost: round2(mean(recentExams.map((e) => e.incorrect_count! / 4))) },
    before,
    verdict,
    subjects,
  };
}

export const VERDICT_TEXT: Record<AttemptVerdict, { title: string; detail: string }> = {
  time: {
    title: "Boş bırakılan soru artıyor",
    detail: "Son denemelerde daha çok soru boş kaldı. Süre yetişmiyor ya da soru seçimi zorlaşıyor olabilir; deneme sırasında takılınan soruyu işaretleyip geçmek işe yarar.",
  },
  risky: {
    title: "Tahminler riskli",
    detail: "Cevaplanan soruların önemli bir kısmı yanlış. Her 4 yanlış 1 doğruyu götürür; hiçbir şıkkı eleyemediğin soruyu boş bırakmak daha güvenli.",
  },
  cautious: {
    title: "Biraz fazla temkinli",
    detail: "Yanlış oranı düşük ama çok soru boş kalıyor. En az bir şıkkı eleyebildiğin soruda işaretlemek ortalamada net kazandırır.",
  },
  balanced: {
    title: "Boş ve yanlış dengeli",
    detail: "Boş bırakma ve yanlış işaretleme belirgin bir sorun göstermiyor.",
  },
};
