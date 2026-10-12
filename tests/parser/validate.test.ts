import { describe, expect, it } from "vitest";
import { emptyDraft, type ExamDraft } from "@/lib/parser/types";
import { validateDraft } from "@/lib/parser/validate";

function draft(): ExamDraft {
  const d = emptyDraft();
  d.exam = {
    ...d.exam,
    exam_type: "TYT",
    exam_name: "Deneme",
    exam_date: "2026-10-01",
    correct_count: 30,
    incorrect_count: 8,
    blank_count: 2,
    total_net: 28,
  };
  d.subjects = [
    {
      subject_code: "TYT_TR",
      parent_subject_code: null,
      is_group_total: true,
      source_subject_name: "TYT-TÜRKÇE",
      question_count: 40,
      correct_count: 30,
      incorrect_count: 8,
      blank_count: 2,
      net: 28,
      computed_net: 28,
      reference_avg: null,
    },
  ];
  return d;
}

const opts = { today: "2026-10-12" };

describe("tutarlılık kontrolleri", () => {
  it("geçerli taslak", () => {
    expect(validateDraft(draft(), opts)).toEqual([]);
  });
  it("D+Y+B ≠ soru → hata", () => {
    const d = draft();
    d.subjects[0].blank_count = 5;
    expect(validateDraft(d, opts).some((i) => i.level === "error" && i.path === "subjects.0.question_count")).toBe(true);
  });
  it("net uyuşmazlığı → uyarı, kayıt engellenmez", () => {
    const d = draft();
    d.subjects[0].net = 27.5;
    const issues = validateDraft(d, opts);
    expect(issues.find((i) => i.path === "subjects.0.net")?.level).toBe("warning");
  });
  it("negatif değer → hata", () => {
    const d = draft();
    d.subjects[0].incorrect_count = -1;
    expect(validateDraft(d, opts).some((i) => i.level === "error")).toBe(true);
  });
  it("sıralama katılımcıdan büyük → hata", () => {
    const d = draft();
    d.exam.rank_general = 500;
    d.exam.participants_general = 100;
    expect(validateDraft(d, opts).some((i) => i.path === "exam.rank_general" && i.level === "error")).toBe(true);
  });
  it("gelecek tarih ve eksik tür → hata", () => {
    const d = draft();
    d.exam.exam_date = "2027-01-01";
    d.exam.exam_type = null;
    const paths = validateDraft(d, opts)
      .filter((i) => i.level === "error")
      .map((i) => i.path);
    expect(paths).toEqual(expect.arrayContaining(["exam.exam_date", "exam.exam_type"]));
  });
  it("tanınmayan ders → hata", () => {
    const d = draft();
    d.subjects[0].subject_code = null;
    expect(validateDraft(d, opts).some((i) => i.path === "subjects.0.subject_code")).toBe(true);
  });
  it("konu analizi ile ders sonucu uyuşmazlığı → uyarı", () => {
    const d = draft();
    d.questions = [
      {
        subject_code: "TYT_TR",
        question_no: 1,
        source_topic_label: null,
        topic_name: null,
        correct_answer: "A",
        student_answer: "A",
        outcome: "correct",
      },
    ];
    expect(
      validateDraft(d, opts).some((i) => i.level === "warning" && i.message.includes("konu analizindeki")),
    ).toBe(true);
  });
});
