import { describe, expect, it } from "vitest";
import { manualDraft, recalcManual } from "@/lib/import/manual";
import { buildConfirmPayload, diffDrafts } from "@/lib/import/payload";
import { validateDraft } from "@/lib/parser/validate";

describe("elle giriş", () => {
  it("boş, net, grup ve sınav toplamlarını hesaplar", () => {
    const d = manualDraft("TYT");
    const set = (code: string, c: number, w: number) => {
      const row = d.subjects.find((s) => s.subject_code === code)!;
      row.correct_count = c;
      row.incorrect_count = w;
    };
    set("TYT_TR", 30, 8);
    set("TYT_TAR", 3, 2);
    set("TYT_COG", 4, 1);
    set("TYT_FEL", 3, 2);
    set("TYT_DIN", 5, 0);
    set("TYT_MAT_M", 18, 6);
    set("TYT_GEO", 6, 1);
    set("TYT_FIZ", 2, 4);
    set("TYT_KIM", 3, 2);
    set("TYT_BIO", 4, 1);
    const r = recalcManual(d);
    const sos = r.subjects.find((s) => s.subject_code === "TYT_SOS")!;
    expect([sos.correct_count, sos.incorrect_count, sos.blank_count, sos.net]).toEqual([15, 5, 0, 13.75]);
    expect(r.exam).toMatchObject({ question_count: 120, correct_count: 78, incorrect_count: 27, blank_count: 15, total_net: 71.25 });
    r.exam.exam_name = "Elle";
    r.exam.exam_date = "2026-10-01";
    expect(validateDraft(r, { today: "2026-10-12" }).filter((i) => i.level === "error")).toEqual([]);
  });

  it("eksik değerler null kalır, sıfıra çevrilmez", () => {
    const r = recalcManual(manualDraft("AYT"));
    expect(r.exam.total_net).toBeNull();
    expect(r.subjects.every((s) => s.blank_count === null)).toBe(true);
  });
});

describe("onay yükü", () => {
  it("kullanıcı düzeltmelerini revizyon için listeler", () => {
    const a = manualDraft("TYT");
    const b = structuredClone(a);
    b.exam.rank_general = 100;
    b.subjects[0].correct_count = 10;
    const diff = diffDrafts(a, b)!;
    expect(Object.keys(diff)).toEqual(expect.arrayContaining(["exam.rank_general", "subjects.TYT_TR.correct_count"]));
  });

  it("mevcut konuya bağlar, yenisi için ad gönderir", () => {
    const d = manualDraft("TYT");
    d.questions = [
      { subject_code: "TYT_TR", question_no: 1, source_topic_label: "Paragrafta Cümle Yoruml…", topic_name: "Paragrafta Cümle Yoruml…", correct_answer: "A", student_answer: "A", outcome: "correct" },
      { subject_code: "TYT_TR", question_no: 2, source_topic_label: "Ses Bilgisi", topic_name: "Ses Bilgisi", correct_answer: "A", student_answer: null, outcome: "blank" },
    ];
    const p = buildConfirmPayload({
      draft: d,
      original: null,
      sourceKind: "manual",
      options: { historyRows: [], upgradeExamId: null },
      topics: [{ id: "t1", subject_code: "TYT_TR", name: "Paragrafta Cümle Yorumlama", aliases: [] }],
    });
    expect(p.questions[0]).toMatchObject({ topic_id: "t1", topic_name: null });
    expect(p.questions[1]).toMatchObject({ topic_id: null, topic_name: "Ses Bilgisi" });
  });

  it("iptal edilen soru, aynı adda konu olsa bile hiçbir konuya bağlanmaz", () => {
    const d = manualDraft("TYT");
    d.questions = [
      { subject_code: "TYT_MAT_M", question_no: 18, source_topic_label: "İPTAL", topic_name: null, correct_answer: null, student_answer: null, outcome: "correct" },
    ];
    const p = buildConfirmPayload({
      draft: d,
      original: null,
      sourceKind: "pdf",
      options: { historyRows: [], upgradeExamId: null },
      topics: [{ id: "t9", subject_code: "TYT_MAT_M", name: "İPTAL", aliases: [] }],
    });
    expect(p.questions[0]).toMatchObject({ topic_id: null, topic_name: null, outcome: "correct", source_topic_label: "İPTAL" });
  });
});
