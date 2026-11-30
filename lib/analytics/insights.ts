import { round2 } from "@/lib/domain/numbers";
import { subjectName, topLevelSubjects, type ExamType } from "@/lib/domain/subjects";
import { daysBetween } from "@/lib/domain/yks-calendar";
import { byDateAsc, subjectResult, type ExamWithSubjects } from "./series";

/**
 * Kurala dayalı, açıklanabilir içgörüler. Her içgörü hangi veriden çıktığını söyler;
 * tahmin veya yapay zekâ yorumu içermez.
 */
export type Insight = {
  id: string;
  tone: "positive" | "warning" | "info";
  title: string;
  /** Özet cümlesinde kullanılan kısa ifade (küçük harfle başlar) */
  short: string;
  detail: string;
  href?: string;
};

export type SubjectTarget = { subject_code: string; target_net: number; due_date: string | null };

const STREAK = 3;

function rising(values: number[]) {
  return values.length >= STREAK && values.slice(-STREAK).every((v, i, a) => i === 0 || v > a[i - 1]);
}
function falling(values: number[]) {
  return values.length >= STREAK && values.slice(-STREAK).every((v, i, a) => i === 0 || v < a[i - 1]);
}

/** En küçük kareler eğimi: sınav başına net değişimi. */
export function slopePerExam(values: number[]): number | null {
  const n = values.length;
  if (n < 2) return null;
  const mx = (n - 1) / 2;
  const my = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  values.forEach((y, x) => {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  });
  return den === 0 ? null : num / den;
}

export function computeInsights(
  all: ExamWithSubjects[],
  type: ExamType,
  opts: { targets?: SubjectTarget[]; today: string } = { today: "" },
): Insight[] {
  // Özet (geçmiş tablosu) kayıtlarında D/Y/B yoktur; yalnızca toplam/ders netleri kullanılır
  const exams = all.filter((e) => e.exam_type === type && e.total_net != null).sort(byDateAsc);
  const out: Insight[] = [];
  if (exams.length < 2) return out;
  const nets = exams.map((e) => e.total_net!);
  const latest = exams.at(-1)!;

  // 1) Rekor
  const prevBest = Math.max(...nets.slice(0, -1));
  if (nets.at(-1)! > prevBest) {
    out.push({
      id: `${type}-record`,
      tone: "positive",
      title: `${type} rekoru: ${latest.total_net!.toLocaleString("tr-TR")} net`,
      short: `${type} rekoru kırıldı`,
      detail: `${latest.exam_name} şimdiye kadarki en yüksek ${type} netin; önceki en iyi ${prevBest.toLocaleString("tr-TR")}.`,
      href: `/exams/${latest.id}`,
    });
  }

  // 2) Toplam nette seri
  if (rising(nets)) {
    const gain = round2(nets.at(-1)! - nets.at(-STREAK)!);
    out.push({ id: `${type}-rising`, tone: "positive", title: `${type} netin ${STREAK} denemedir yükseliyor`, short: `${type} neti ${STREAK} denemedir yükseliyor`, detail: `Son ${STREAK} denemede toplam +${gain.toLocaleString("tr-TR")} net.` });
  } else if (falling(nets)) {
    const loss = round2(nets.at(-STREAK)! - nets.at(-1)!);
    out.push({
      id: `${type}-falling`,
      tone: "warning",
      title: `${type} netin ${STREAK} denemedir düşüyor`,
      short: `${type} neti ${STREAK} denemedir düşüyor`,
      detail: `Son ${STREAK} denemede toplam −${loss.toLocaleString("tr-TR")} net. Hangi testte düştüğüne Ders Analizi'nden bakabilirsin.`,
      href: `/analiz/dersler?type=${type}`,
    });
  }

  // 3) Test bazında seriler
  for (const s of topLevelSubjects(type)) {
    const series = exams.map((e) => subjectResult(e, s.code)?.net).filter((v): v is number => v != null);
    if (rising(series)) {
      out.push({ id: `${s.code}-rising`, tone: "positive", title: `${type} ${s.name} istikrarlı yükseliyor`, short: `${s.name} ${STREAK} denemedir yükseliyor`, detail: `${s.name} neti son ${STREAK} denemedir artıyor (${series.slice(-STREAK).map((v) => v.toLocaleString("tr-TR")).join(" → ")}).` });
    } else if (falling(series)) {
      out.push({ id: `${s.code}-falling`, tone: "warning", title: `${type} ${s.name} netinde düşüş`, short: `${s.name} netinde düşüş var`, detail: `${s.name} neti son ${STREAK} denemedir azalıyor (${series.slice(-STREAK).map((v) => v.toLocaleString("tr-TR")).join(" → ")}).`, href: `/analiz/konular?type=${type}` });
    }
  }

  // 4) Boşlar artıyor → süre yönetimi
  const withCounts = exams.filter((e) => e.blank_count != null && e.question_count);
  if (withCounts.length >= 4) {
    const blanks = withCounts.map((e) => e.blank_count!);
    const recent = blanks.slice(-2).reduce((a, b) => a + b, 0) / 2;
    const before = blanks.slice(-4, -2).reduce((a, b) => a + b, 0) / 2;
    if (recent - before >= 4) {
      out.push({
        id: `${type}-blanks`,
        tone: "warning",
        title: "Boş bıraktığın soru sayısı artıyor",
        short: `${type}'de boş bırakılan soru sayısı arttı`,
        detail: `Son iki denemede ortalama ${round2(recent).toLocaleString("tr-TR")} boş (öncesinde ${round2(before).toLocaleString("tr-TR")}). Süre yönetimi veya soru seçimi sorun olabilir.`,
      });
    }
  }

  // 5) Yanlış oranı yüksek → net kaybı
  if (latest.correct_count != null && latest.incorrect_count != null && latest.correct_count + latest.incorrect_count > 0) {
    const ratio = latest.incorrect_count / (latest.correct_count + latest.incorrect_count);
    if (ratio >= 0.3) {
      out.push({
        id: `${type}-wrong-ratio`,
        tone: "info",
        title: "Yanlışlar netini aşındırıyor",
        short: "yanlışlar neti aşındırıyor",
        detail: `Son denemede cevapladığın soruların %${Math.round(ratio * 100)}'i yanlış; ${latest.incorrect_count} yanlış ${round2(latest.incorrect_count / 4).toLocaleString("tr-TR")} doğruyu götürdü. Emin olmadığın sorularda eleme yapmadan işaretlememeyi dene.`,
      });
    }
  }

  // 6) Ders hedefleri: gereken hız ↔ mevcut eğilim
  for (const t of opts.targets ?? []) {
    const series = exams.map((e) => subjectResult(e, t.subject_code)?.net).filter((v): v is number => v != null);
    const current = series.at(-1);
    if (current == null || !t.due_date || !opts.today) continue;
    const name = subjectName(t.subject_code);
    if (current >= t.target_net) {
      out.push({ id: `target-${t.subject_code}`, tone: "positive", title: `${name} hedefine ulaştın`, short: `${name} hedefine ulaşıldı`, detail: `Son denemede ${current.toLocaleString("tr-TR")} net; hedef ${t.target_net.toLocaleString("tr-TR")}.`, href: "/analiz/hedefler" });
      continue;
    }
    const weeks = daysBetween(opts.today, t.due_date) / 7;
    if (weeks <= 0) continue;
    const needed = (t.target_net - current) / weeks;
    // Denemeler yaklaşık haftalık; eğilim son 5 denemeden
    const trend = slopePerExam(series.slice(-5));
    const onTrack = trend != null && trend >= needed;
    out.push({
      id: `target-${t.subject_code}`,
      tone: onTrack ? "positive" : "warning",
      title: onTrack ? `${name} hedefi için doğru yoldasın` : `${name} hedefi için hız gerekiyor`,
      short: onTrack ? `${name} hedefi yolunda` : `${name} hedefi için hız gerekiyor`,
      detail: `Hedefe ${(t.target_net - current).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} net var; haftada ~${round2(needed).toLocaleString("tr-TR")} net artış gerekiyor${trend != null ? `, son eğilimin deneme başına ${trend >= 0 ? "+" : ""}${round2(trend).toLocaleString("tr-TR")}` : ""}.`,
      href: "/analiz/hedefler",
    });
  }

  // Önce uyarılar, sonra olumlular, sonra bilgiler
  const order = { warning: 0, positive: 1, info: 2 } as const;
  return out.sort((a, b) => order[a.tone] - order[b.tone]);
}

/**
 * Ana ekrandaki tek cümle: en önemli olumlu gelişme ve en önemli uyarı (varsa).
 * Örn. "Matematik 3 denemedir yükseliyor; TYT'de boş bırakılan soru sayısı arttı."
 */
export function summarySentence(insights: Insight[]): string | null {
  const positive = insights.find((i) => i.tone === "positive");
  const warning = insights.find((i) => i.tone === "warning");
  const parts = [positive, warning].filter((i): i is Insight => Boolean(i)).map((i) => i.short);
  if (!parts.length) return null;
  const text = parts.join("; ");
  return text.charAt(0).toLocaleUpperCase("tr") + text.slice(1) + ".";
}
