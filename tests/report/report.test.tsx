import { renderToBuffer } from "@react-pdf/renderer";
import { extractText, getDocumentProxy } from "unpdf";
import { describe, expect, it, vi } from "vitest";
import type { ExamWithSubjects } from "@/lib/analytics/series";
import { buildReport } from "@/lib/report/data";

vi.mock("server-only", () => ({}));

const exam = (i: number, type: "TYT" | "AYT", net: number): ExamWithSubjects =>
  ({
    id: `e${i}`,
    exam_type: type,
    exam_name: `Deneme ${i}`,
    exam_date: `2026-11-${String(i + 1).padStart(2, "0")}`,
    created_at: `2026-11-${String(i + 1).padStart(2, "0")}T10:00:00Z`,
    total_net: net,
    rank_general: 1000 + i,
    participants_general: 20000,
    osym_equivalent_ranks: null,
    score_details: null,
    score_type: type === "TYT" ? "TYT" : "SAY",
    subjects: [{ subject_code: type === "TYT" ? "TYT_MAT" : "AYT_MAT", net: net / 3, parent_subject_code: null, is_group_total: true, question_count: 40 }],
  }) as unknown as ExamWithSubjects;

function model(over: Partial<Parameters<typeof buildReport>[0]> = {}) {
  return buildReport({
    studentName: "Ece Yılmaz",
    today: "2026-11-29",
    yks: { date: "2027-06-19", estimated: true },
    periodDays: 30,
    exams: [exam(0, "TYT", 60), exam(1, "TYT", 64), exam(2, "TYT", 70), exam(3, "AYT", 30), exam(30, "TYT", 99)],
    recommendations: [
      { topic: "Türev", subject_code: "AYT_MAT_M", reason: "r1", status: "pending" },
      { topic: "Optik", subject_code: "TYT_FIZ", reason: "r2", status: "completed" },
    ],
    goals: [],
    targets: [{ subject_code: "TYT_MAT", target_net: 30, due_date: "2027-03-01" }],
    planWeeks: [
      { week: "2026-11-16", total: 4, done: 3 },
      { week: "2026-11-23", total: 6, done: 1 },
    ],
    ...over,
  });
}

describe("veli raporu verisi", () => {
  it("yalnızca dönem içindeki denemeleri ve bekleyen önerileri alır", () => {
    const m = model();
    expect(m.from).toBe("2026-10-30");
    expect(m.exams.map((e) => e.name)).not.toContain("Deneme 30"); // bugünden sonraki tarih dönem dışıdır
    expect(m.sections.find((s) => s.type === "TYT")).toMatchObject({ count: 3, latest: 70, best: 70, change: 10 });
    expect(m.focus.map((f) => f.topic)).toEqual(["Türev"]);
    expect(m.plan).toEqual({ weeks: 2, total: 10, done: 4, rate: 40 });
    expect(m.yks.days).toBe(202);
  });

  it("deneme yoksa bölüm üretmez", () => {
    expect(model({ exams: [] }).sections).toEqual([]);
  });
});

describe("veli raporu PDF", () => {
  it("Türkçe metin, uyarı ve sayfa numarasıyla üretilir", async () => {
    const { ParentReport } = await import("@/lib/report/document");
    const pdf = await renderToBuffer(<ParentReport m={model()} />);
    const doc = await getDocumentProxy(new Uint8Array(pdf));
    const { text } = await extractText(doc, { mergePages: true });
    expect(text).toContain("Ece Yılmaz");
    expect(text).toContain("Öncelikli konular");
    expect(text).toMatch(/kesin yerleştirme sonucu değildir/);
    expect(text).toMatch(/Sayfa 1\/\d/);
  }, 30_000);
});
