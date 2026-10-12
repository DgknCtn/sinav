import { describe, expect, it } from "vitest";
import { computeTopicSignals } from "@/lib/analytics/recommendations";
import {
  applyFilters,
  compareExams,
  percentile,
  previousComparable,
  strengths,
  subjectStats,
  trendSeries,
  typeOverview,
  type ExamWithSubjects,
} from "@/lib/analytics/series";

let seq = 0;
function exam(p: Partial<ExamWithSubjects> & { exam_date: string }, nets: Record<string, number | null> = {}): ExamWithSubjects {
  const id = p.id ?? `e${++seq}`;
  return {
    id,
    student_profile_id: "p",
    exam_type: "TYT",
    exam_name: `Deneme ${id}`,
    exam_name_normalized: `deneme ${id}`,
    booklet: null,
    question_count: 120,
    correct_count: null,
    incorrect_count: null,
    blank_count: null,
    total_net: null,
    score: null,
    score_type: null,
    score_coefficient_note: null,
    score_details: null,
    rank_general: null,
    rank_institution: null,
    rank_branch: null,
    rank_class: null,
    participants_general: null,
    participants_institution: null,
    participants_branch: null,
    participants_class: null,
    osym_equivalent_ranks: null,
    source_kind: "pdf",
    import_status: "verified",
    created_at: `${p.exam_date}T10:00:00Z`,
    updated_at: `${p.exam_date}T10:00:00Z`,
    subjects: Object.entries(nets).map(([code, net], i) => ({
      id: `${id}-${i}`,
      exam_id: id,
      subject_code: code,
      parent_subject_code: null,
      is_group_total: false,
      source_subject_name: null,
      question_count: code === "TYT_TR" ? 40 : 20,
      correct_count: null,
      incorrect_count: null,
      blank_count: null,
      net,
      computed_net: null,
      reference_avg: null,
    })),
    ...p,
  };
}

const a = exam({ id: "a", exam_date: "2026-09-01", total_net: 60, rank_general: 5000, participants_general: 10000 }, { TYT_TR: 25, TYT_MAT: 15 });
const b = exam({ id: "b", exam_date: "2026-09-15", total_net: 70 }, { TYT_TR: 28, TYT_MAT: 20 });
const c = exam({ id: "c", exam_date: "2026-10-01", total_net: 65, rank_general: 4000, participants_general: 20000 }, { TYT_TR: 30, TYT_MAT: 12 });
const ayt = exam({ id: "y", exam_date: "2026-10-05", exam_type: "AYT", total_net: 40 });
const all = [c, ayt, a, b];

describe("seriler ve özetler", () => {
  it("önceki karşılaştırılabilir sınav aynı türden ve daha eskidir", () => {
    expect(previousComparable(all, c)?.id).toBe("b");
    expect(previousComparable(all, a)).toBeNull();
    expect(previousComparable(all, ayt)).toBeNull();
    expect(previousComparable(all, c, (e) => e.rank_general != null)?.id).toBe("a");
  });

  it("tür özeti: son, en yüksek, son 3 ortalaması ve değişim", () => {
    const o = typeOverview(all, "TYT");
    expect(o.latest?.id).toBe("c");
    expect(o.best?.id).toBe("b");
    expect(o.recentAverage).toBe(65);
    expect(o.deltaFromPrevious).toBe(-5);
    expect(o.latestRanked?.id).toBe("c");
  });

  it("filtreler: tür, tarih ve son N", () => {
    expect(applyFilters(all, { type: "TYT" }).map((e) => e.id)).toEqual(["a", "b", "c"]);
    expect(applyFilters(all, { from: "2026-09-10", to: "2026-10-01" }).map((e) => e.id)).toEqual(["b", "c"]);
    expect(applyFilters(all, { last: 2 }).map((e) => e.id)).toEqual(["b", "c", "y"]);
  });

  it("ders istatistikleri ve eğilim serisi", () => {
    const tr = subjectStats(all, "TYT", ["TYT_TR"])[0];
    expect([tr.latest, tr.best, tr.average, tr.delta]).toEqual([30, 30, 27.67, 2]);
    expect(trendSeries(all, "TYT").map((p) => p.total)).toEqual([60, 70, 65]);
  });

  it("yüzdelik", () => {
    expect(percentile(3965, 9024)).toBe(43.94);
    expect(percentile(null, 100)).toBeNull();
  });

  it("güçlü/zayıf alanlar net/soru oranına göre", () => {
    const s = strengths(all, "TYT");
    expect(s.strong[0].code).toBe("TYT_TR");
  });
});

describe("karşılaştırma", () => {
  it("farklı türler karşılaştırılmaz ve nedeni açıklanır", () => {
    const r = compareExams(a, ayt);
    expect(r.comparable).toBe(false);
    if (!r.comparable) expect(r.reason).toContain("farklı sınav türleri");
  });

  it("ders farkları ve katılımcı uyarısı", () => {
    const r = compareExams(c, a);
    expect(r.comparable).toBe(true);
    if (!r.comparable) return;
    expect(r.totalDelta).toBe(5);
    expect(r.rows.find((x) => x.code === "TYT_MAT")?.delta).toBe(-3);
    expect(r.rank).toMatchObject({ a: 5000, b: 4000, aPct: 50, bPct: 20, sameParticipants: false });
    expect(r.notes.join(" ")).toContain("Katılımcı sayıları farklı");
  });
});

describe("konu önerileri", () => {
  const f = (exam_id: string, exam_date: string, topic_id: string, outcome: "correct" | "wrong" | "blank") => ({
    exam_id,
    exam_date,
    subject_code: "TYT_MAT_M",
    topic_id,
    outcome,
  });

  it("tekrarlayan yanlışları açıklamasıyla önerir, tek soruluk konuyu önermez", () => {
    const signals = computeTopicSignals([
      f("e1", "2026-09-01", "oran", "wrong"),
      f("e2", "2026-09-10", "oran", "wrong"),
      f("e2", "2026-09-10", "oran", "correct"),
      f("e1", "2026-09-01", "kume", "correct"),
      f("e2", "2026-09-10", "kume", "correct"),
      f("e2", "2026-09-10", "tek", "wrong"),
    ]);
    expect(signals.map((s) => s.topic_id)).toEqual(["oran"]);
    expect(signals[0].reason).toContain("3 sorunun 2 yanlış");
    expect(signals[0].reason).toContain("En son denemede de kaçırıldı");
  });

  it("boş ağırlıklı konular 'pratik' türündedir", () => {
    const s = computeTopicSignals([f("e1", "2026-09-01", "x", "blank"), f("e2", "2026-09-02", "x", "blank")]);
    expect(s[0].type).toBe("practice");
  });

  it("yalnızca son 5 sınavı dikkate alır", () => {
    const facts = [
      ...["01", "02"].map((d, i) => f(`old${i}`, `2026-01-${d}`, "eski", "wrong")),
      ...["01", "02", "03", "04", "05"].map((d, i) => f(`new${i}`, `2026-05-${d}`, "yeni", "correct")),
    ];
    expect(computeTopicSignals(facts)).toEqual([]);
  });
});
