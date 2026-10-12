import { describe, expect, it } from "vitest";
import { goalProgress } from "@/lib/analytics/goals";
import { topicTable } from "@/lib/analytics/topics";
import type { ExamRow } from "@/lib/data/types";
import { goalInputSchema } from "@/lib/goals/schema";

function exam(p: Partial<ExamRow> & { id: string; exam_date: string }): ExamRow {
  return {
    student_profile_id: "p",
    exam_type: "TYT",
    exam_name: p.id,
    exam_name_normalized: p.id,
    booklet: null,
    question_count: null,
    correct_count: null,
    incorrect_count: null,
    blank_count: null,
    total_net: 60,
    score: null,
    score_type: "TYT",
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
    created_at: p.exam_date,
    updated_at: p.exam_date,
    ...p,
  };
}

describe("hedef ilerlemesi", () => {
  const exams = [
    exam({ id: "a", exam_date: "2026-09-01", rank_general: 5000, participants_general: 10000 }),
    exam({ id: "b", exam_date: "2026-09-20", rank_general: 3000, participants_general: 10000 }),
    exam({
      id: "c",
      exam_date: "2026-10-09",
      rank_general: 3965,
      participants_general: 9024,
      osym_equivalent_ranks: { "2024": 189440, "2025": 163410 },
    }),
  ];

  it("ÖSYM eşdeğeri varsa en güncel yıla göre mesafe hesaplanır", () => {
    const p = goalProgress({ score_type: "TYT", target_rank: 150000 }, exams);
    expect(p.latest).toMatchObject({ examId: "c", osymYear: "2025", osymRank: 163410 });
    expect(p.distance).toBe(13410);
    expect(p.recentPercentiles.map((r) => r.value)).toEqual([50, 30, 43.94]);
    expect(p.trend).toBe("improving");
  });

  it("ÖSYM eşdeğeri yoksa deneme sıralamasıyla mesafe hesaplanmaz", () => {
    const p = goalProgress({ score_type: "TYT", target_rank: 1000 }, exams.slice(0, 2));
    expect(p.latest?.rank).toBe(3000);
    expect(p.distance).toBeNull();
    expect(p.note).toContain("doğrudan karşılaştırılamadığı");
  });

  it("sıralama verisi yoksa hesap yapılmaz", () => {
    const p = goalProgress({ score_type: "SAY", target_rank: 1000 }, exams);
    expect(p.examType).toBe("AYT");
    expect(p.latest).toBeNull();
    expect(p.distance).toBeNull();
  });

  it("AYT puan türü satırı score_details'tan okunur", () => {
    const ayt = exam({
      id: "y",
      exam_date: "2026-10-10",
      exam_type: "AYT",
      score_type: "EA",
      participants_general: 5000,
      score_details: [
        { score_type: "SAY", rank_general: 1200, osym_equivalent_ranks: { "2025": 40000 } },
        { score_type: "EA", rank_general: 2500, osym_equivalent_ranks: {} },
      ],
    });
    const p = goalProgress({ score_type: "SAY", target_rank: 30000 }, [ayt]);
    expect(p.latest).toMatchObject({ rank: 1200, osymRank: 40000 });
    expect(p.distance).toBe(10000);
  });
});

describe("konu tablosu", () => {
  it("konu × sınav hücreleri ve doğruluk sıralaması", () => {
    const f = (exam_id: string, topic_id: string, outcome: "correct" | "wrong" | "blank") => ({
      exam_id,
      exam_date: exam_id === "e1" ? "2026-09-01" : "2026-09-10",
      exam_name: exam_id,
      exam_type: "TYT" as const,
      subject_code: "TYT_TR",
      topic_id,
      outcome,
    });
    const t = topicTable(
      [f("e1", "p", "correct"), f("e2", "p", "wrong"), f("e2", "p", "correct"), f("e1", "s", "wrong"), f("e2", "s", "blank")],
      new Map([
        ["p", { name: "Paragraf", subject_code: "TYT_TR" }],
        ["s", { name: "Ses Bilgisi", subject_code: "TYT_TR" }],
      ]),
    );
    expect(t.exams.map((e) => e.id)).toEqual(["e1", "e2"]);
    expect(t.rows.map((r) => [r.name, r.accuracy, r.exams])).toEqual([
      ["Ses Bilgisi", 0, 2],
      ["Paragraf", 66.67, 2],
    ]);
    expect(t.rows[1].byExam.e2).toEqual({ questions: 2, correct: 1, wrong: 1, blank: 0 });
  });
});

describe("hedef formu doğrulaması", () => {
  it("binlik ayırıcılı sıralamayı ve boş alanları kabul eder", () => {
    const r = goalInputSchema.parse({ university_name: "ODTÜ", program_name: "Bilgisayar Müh.", score_type: "SAY", target_rank: "15.000", exam_year: "" });
    expect(r).toMatchObject({ target_rank: 15000, exam_year: null });
  });
  it("kısmi güncellemede gönderilmeyen alanlara dokunmaz", () => {
    const r = goalInputSchema.partial().parse({ program_name: "Tıp" });
    expect(r).not.toHaveProperty("target_rank", null);
    expect(r.program_name).toBe("Tıp");
  });
  it("geçersiz puan türünü reddeder", () => {
    expect(goalInputSchema.safeParse({ university_name: "A", program_name: "B", score_type: "XYZ" }).success).toBe(false);
  });
});
