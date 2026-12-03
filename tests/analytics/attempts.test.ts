import { describe, expect, it } from "vitest";
import { attemptBalance } from "@/lib/analytics/attempts";
import type { ExamWithSubjects } from "@/lib/analytics/series";

let n = 0;
const exam = (c: number, w: number, b: number, subjects: ExamWithSubjects["subjects"] = []) => {
  n++;
  const d = `2026-10-${String(n).padStart(2, "0")}`;
  return {
    id: `e${n}`, exam_type: "TYT", exam_name: `D${n}`, exam_date: d, created_at: `${d}T10:00:00Z`,
    question_count: c + w + b, correct_count: c, incorrect_count: w, blank_count: b, subjects,
  } as unknown as ExamWithSubjects;
};
const subj = (code: string, c: number, w: number, b: number) =>
  ({ subject_code: code, question_count: c + w + b, correct_count: c, incorrect_count: w, blank_count: b }) as ExamWithSubjects["subjects"][number];

describe("cevaplama dengesi", () => {
  it("tek denemede hesaplanmaz; eksik sayılı deneme atlanır", () => {
    expect(attemptBalance([exam(80, 20, 20)], "TYT")).toBeNull();
    const partial = { ...exam(80, 20, 20), blank_count: null } as unknown as ExamWithSubjects;
    expect(attemptBalance([exam(80, 20, 20), partial], "TYT")).toBeNull();
  });

  it("boş oranı 5 puan artarsa 'süre' (öncelikli)", () => {
    const list = [exam(90, 20, 10), exam(90, 20, 10), exam(90, 20, 10), exam(80, 15, 25), exam(80, 15, 25), exam(80, 15, 25)];
    const r = attemptBalance(list, "TYT")!;
    expect(r.verdict).toBe("time");
    expect(r.before!.blankRate).toBeCloseTo(10 / 120);
    expect(r.recent.blankRate).toBeCloseTo(25 / 120);
  });

  it("cevaplananların %30'u yanlışsa 'riskli'; yanlışlar yüzünden kaybedilen net", () => {
    const r = attemptBalance([exam(70, 35, 15), exam(70, 30, 20)], "TYT")!;
    expect(r.before).toBeNull();
    expect(r.verdict).toBe("risky");
    expect(r.points.map((p) => p.netLost)).toEqual([8.75, 7.5]);
    expect(r.recent.netLost).toBe(8.13);
  });

  it("çok boş + az yanlış → 'fazla temkinli'; aksi hâlde dengeli", () => {
    expect(attemptBalance([exam(80, 10, 30), exam(82, 10, 28)], "TYT")!.verdict).toBe("cautious");
    expect(attemptBalance([exam(90, 20, 10), exam(92, 18, 10)], "TYT")!.verdict).toBe("balanced");
  });

  it("ders kırılımı son pencerede, soru ağırlıklı ve grup toplamı hariç", () => {
    const r = attemptBalance(
      [
        exam(90, 20, 10, [subj("TYT_MAT", 20, 10, 10), subj("TYT_MAT_M", 15, 8, 7), subj("TYT_TR", 30, 5, 5)]),
        exam(90, 20, 10, [subj("TYT_MAT_M", 10, 5, 15), subj("TYT_TR", 32, 4, 4)]),
      ],
      "TYT",
    )!;
    const mat = r.subjects.find((s) => s.code === "TYT_MAT_M")!;
    expect(mat.questions).toBe(60);
    expect(mat.blankRate).toBeCloseTo(22 / 60);
    expect(r.subjects.some((s) => s.code === "TYT_MAT")).toBe(false);
  });
});
