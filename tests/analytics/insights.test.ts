import { describe, expect, it } from "vitest";
import { computeInsights, slopePerExam } from "@/lib/analytics/insights";
import type { ExamWithSubjects } from "@/lib/analytics/series";
import { addDays, daysBetween, estimatedYksDate, resolveYksDate, weekStart } from "@/lib/domain/yks-calendar";

function exam(i: number, net: number, extra: Partial<ExamWithSubjects> = {}, mat?: number): ExamWithSubjects {
  return {
    id: `e${i}`,
    exam_type: "TYT",
    exam_name: `Deneme ${i}`,
    exam_date: `2026-10-${String(i + 1).padStart(2, "0")}`,
    created_at: `2026-10-${String(i + 1).padStart(2, "0")}T10:00:00Z`,
    total_net: net,
    correct_count: null,
    incorrect_count: null,
    blank_count: null,
    question_count: 120,
    source_kind: "manual",
    subjects: mat == null ? [] : [{ subject_code: "TYT_MAT", net: mat } as ExamWithSubjects["subjects"][number]],
    ...extra,
  } as ExamWithSubjects;
}

describe("YKS takvimi", () => {
  it("tahmini tarih Haziran'ın üçüncü cumartesisidir", () => {
    expect(estimatedYksDate(2026)).toBe("2026-06-20");
    expect(new Date(estimatedYksDate(2027)).getUTCDay()).toBe(6);
  });

  it("profildeki tarih tahminin önüne geçer", () => {
    expect(resolveYksDate({ yks_date: "2027-06-12", exam_year: 2027 }, "2026-11-29")).toEqual({ date: "2027-06-12", estimated: false });
    expect(resolveYksDate({ exam_year: 2027 }, "2026-11-29")).toEqual({ date: estimatedYksDate(2027), estimated: true });
  });

  it("sınav yılı yoksa geçmiş tarih yerine gelecek yılın tahmini kullanılır", () => {
    expect(resolveYksDate({}, "2026-11-29").date).toBe(estimatedYksDate(2027));
  });

  it("gün farkı ve hafta başlangıcı", () => {
    expect(daysBetween("2026-11-29", "2026-12-06")).toBe(7);
    expect(weekStart("2026-11-29")).toBe("2026-11-23"); // pazar → önceki pazartesi
    expect(weekStart("2026-11-23")).toBe("2026-11-23");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("içgörüler", () => {
  it("rekor ve üç denemelik yükselişi bildirir", () => {
    const list = computeInsights([exam(0, 60), exam(1, 62), exam(2, 65), exam(3, 70)], "TYT", { today: "2026-11-01" });
    expect(list.map((i) => i.id)).toEqual(expect.arrayContaining(["TYT-record", "TYT-rising"]));
  });

  it("düşüşü uyarı olarak en üste koyar", () => {
    const list = computeInsights([exam(0, 70), exam(1, 66), exam(2, 63), exam(3, 60)], "TYT", { today: "2026-11-01" });
    expect(list[0]).toMatchObject({ id: "TYT-falling", tone: "warning" });
  });

  it("artan boşları süre yönetimi uyarısına çevirir", () => {
    const b = (i: number, blank: number) => exam(i, 60, { blank_count: blank, correct_count: 60, incorrect_count: 10 });
    const list = computeInsights([b(0, 10), b(1, 11), b(2, 17), b(3, 18)], "TYT", { today: "2026-11-01" });
    expect(list.some((i) => i.id === "TYT-blanks")).toBe(true);
  });

  it("ders hedefi için gereken hızı eğilimle karşılaştırır", () => {
    const exams = [exam(0, 60, {}, 20), exam(1, 61, {}, 21), exam(2, 62, {}, 22)];
    const slow = computeInsights(exams, "TYT", { today: "2026-11-01", targets: [{ subject_code: "TYT_MAT", target_net: 32, due_date: "2026-11-29" }] });
    expect(slow.find((i) => i.id === "target-TYT_MAT")).toMatchObject({ tone: "warning" });
    const fine = computeInsights(exams, "TYT", { today: "2026-11-01", targets: [{ subject_code: "TYT_MAT", target_net: 25, due_date: "2027-03-01" }] });
    expect(fine.find((i) => i.id === "target-TYT_MAT")).toMatchObject({ tone: "positive" });
  });

  it("tek deneme ile içgörü üretmez", () => {
    expect(computeInsights([exam(0, 60)], "TYT", { today: "2026-11-01" })).toEqual([]);
  });

  it("eğim, deneme başına net değişimidir", () => {
    expect(slopePerExam([10, 12, 14])).toBe(2);
    expect(slopePerExam([5])).toBeNull();
  });
});

describe("güçlü/gelişmeli dersler", () => {
  it("az dersli türde aynı ders iki listede birden görünmez", async () => {
    const { strengths } = await import("@/lib/analytics/series");
    const mk = (i: number) =>
      ({
        ...exam(i, 40),
        exam_type: "AYT",
        subjects: [
          { subject_code: "AYT_FIZ", net: 10 },
          { subject_code: "AYT_KIM", net: 6 },
          { subject_code: "AYT_BIO", net: 4 },
        ],
      }) as unknown as ExamWithSubjects;
    const s = strengths([mk(0), mk(1)], "AYT");
    const strong = s.strong.map((x) => x.code);
    expect(s.weak.every((x) => !strong.includes(x.code))).toBe(true);
    expect(strong).toEqual(["AYT_FIZ", "AYT_KIM"]);
  });
});

describe("özet cümlesi", () => {
  it("olumlu gelişmeyi ve uyarıyı tek cümlede birleştirir", async () => {
    const { summarySentence } = await import("@/lib/analytics/insights");
    const s = summarySentence([
      { id: "a", tone: "warning", title: "", detail: "", short: "fizik netinde düşüş var" },
      { id: "b", tone: "positive", title: "", detail: "", short: "matematik 3 denemedir yükseliyor" },
    ]);
    expect(s).toBe("Matematik 3 denemedir yükseliyor; fizik netinde düşüş var.");
    expect(summarySentence([])).toBeNull();
  });
});
