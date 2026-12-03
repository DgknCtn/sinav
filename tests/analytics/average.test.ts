import { describe, expect, it } from "vitest";
import { averageComparison, averageSentence, examAverage } from "@/lib/analytics/average";
import type { ExamWithSubjects } from "@/lib/analytics/series";

let n = 0;
const subj = (code: string, net: number, avg: number | null, group = false) =>
  ({ subject_code: code, is_group_total: group, net, reference_avg: avg, parent_subject_code: null }) as unknown as ExamWithSubjects["subjects"][number];
const exam = (tr: [number, number], mat: [number, number], extra: Partial<ExamWithSubjects> = {}) => {
  n++;
  const d = `2026-10-${String(n).padStart(2, "0")}`;
  return {
    id: `e${n}`, exam_type: "TYT", exam_name: `D${n}`, exam_date: d, created_at: `${d}T10:00:00Z`, source_kind: "pdf",
    total_net: tr[0] + mat[0],
    subjects: [subj("TYT_TR", tr[0], tr[1], true), subj("TYT_MAT", mat[0], mat[1], true), subj("TYT_MAT_M", mat[0] - 2, mat[1] - 1)],
    ...extra,
  } as unknown as ExamWithSubjects;
};

describe("deneme ortalamasıyla karşılaştırma", () => {
  it("toplam ortalama grup ortalamalarının toplamıdır; eksikse hesaplanmaz", () => {
    expect(examAverage(exam([30, 24.63], [20, 10.05]))).toBe(34.68);
    expect(examAverage({ ...exam([30, 24], [20, 10]), subjects: [subj("TYT_TR", 30, null, true)] } as never)).toBeNull();
  });

  it("son 5 deneme, üstünde kalınan deneme sayısı, ders ders fark (büyükten küçüğe)", () => {
    const list = [
      exam([20, 25], [10, 12]), // -7
      exam([30, 25], [15, 12]), // +8
      exam([32, 25], [11, 12]), // +6
      exam([28, 25], [12, 12]), // +3
      exam([24, 25], [10, 12]), // -3
      exam([33, 25], [16, 12]), // +12
    ];
    const c = averageComparison(list, "TYT")!;
    expect(c.points).toHaveLength(6);
    expect(c.window).toBe(5);
    expect(c.aboveCount).toBe(4);
    expect(c.meanDiff).toBe(5.2);
    expect(c.latest).toMatchObject({ net: 49, avg: 37, diff: 12 });
    expect(c.subjects.map((s) => [s.code, s.meanDiff])).toEqual([
      ["TYT_TR", 4.4],
      ["TYT_MAT", 0.8],
      ["TYT_MAT_M", -0.2],
    ]);
    expect(averageSentence(c)).toBe("Son 5 denemenin 4'ünde ortalamanın üstünde; ortalama fark +5,20 net.");
  });

  it("özet kayıtlar ve ortalaması olmayan denemeler dışarıda kalır; tek denemede cümle", () => {
    const only = averageComparison([exam([30, 25], [10, 12]), exam([40, 25], [20, 12], { source_kind: "history_table" } as never)], "TYT")!;
    expect(only.points).toHaveLength(1);
    expect(averageSentence(only)).toBe("Son denemede deneme ortalamasının 3,00 net üstünde.");
    expect(averageComparison([], "TYT")).toBeNull();
  });
});
