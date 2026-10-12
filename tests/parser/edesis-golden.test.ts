import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { parseEdesisPdf } from "@/lib/parser/edesis";
import { validateDraft } from "@/lib/parser/validate";
import type { ParseResult } from "@/lib/parser/types";

// Gerçek sınav PDF'i kişisel veri içerdiği için repoda yoktur; yoksa test atlanır.
const FIXTURE = "tests/fixtures/private/tyt-mikroorijinal-2026-10-09.pdf";
const hasFixture = existsSync(FIXTURE);

describe.skipIf(!hasFixture)("Edesis TYT raporu (altın dosya)", () => {
  let r: ParseResult;
  beforeAll(async () => {
    r = await parseEdesisPdf(new Uint8Array(readFileSync(FIXTURE)));
  });

  it("şablonu tanır ve uyarı üretmez", () => {
    expect(r.template).toBe("edesis-tyt-v1");
    expect(r.warnings).toEqual([]);
  });

  it("başlık alanları", () => {
    expect(r.draft.exam).toMatchObject({
      exam_type: "TYT",
      exam_name: "MİKROORİJİNAL TYT-1",
      exam_date: "2026-10-09",
      booklet: "B",
    });
    expect(r.draft.student.number).toBe("1182");
    expect(r.draft.student.class_name).toBe("MEZUN-SAY D");
  });

  it("toplamlar", () => {
    expect(r.draft.exam).toMatchObject({
      question_count: 120,
      correct_count: 78,
      incorrect_count: 27,
      blank_count: 15,
      total_net: 71.25,
    });
  });

  it("ders satırları (boş hücreler D+Y+B=Soru ile tamamlanır)", () => {
    const rows = Object.fromEntries(
      r.draft.subjects.map((s) => [
        s.subject_code,
        [s.question_count, s.correct_count, s.incorrect_count, s.blank_count, s.net, s.reference_avg, s.parent_subject_code, s.is_group_total],
      ]),
    );
    expect(rows).toEqual({
      TYT_TR: [40, 30, 8, 2, 28, 26.04, null, true],
      TYT_TAR: [5, 3, 2, 0, 2.5, 2.91, "TYT_SOS", false],
      TYT_COG: [5, 4, 1, 0, 3.75, 3.2, "TYT_SOS", false],
      TYT_FEL: [5, 3, 2, 0, 2.5, 3.96, "TYT_SOS", false],
      TYT_DIN: [5, 5, 0, 0, 5, 3.19, "TYT_SOS", false],
      TYT_SOS: [20, 15, 5, 0, 13.75, 13.26, null, true],
      TYT_MAT_M: [30, 18, 6, 6, 16.5, 14.54, "TYT_MAT", false],
      TYT_GEO: [10, 6, 1, 3, 5.75, 2.76, "TYT_MAT", false],
      TYT_MAT: [40, 24, 7, 9, 22.25, 17.3, null, true],
      TYT_FIZ: [7, 2, 4, 1, 1, 1.99, "TYT_FEN", false],
      TYT_KIM: [7, 3, 2, 2, 2.5, 2.5, "TYT_FEN", false],
      TYT_BIO: [6, 4, 1, 1, 3.75, 2.03, "TYT_FEN", false],
      TYT_FEN: [20, 9, 7, 4, 7.25, 6.52, null, true],
    });
    // Din Kültürü satırında yanlış/boş hücreleri boştu → türetildi
    expect(r.confidence["subjects.4.incorrect_count"]).toBe("medium");
  });

  it("puan ve sıralamalar", () => {
    expect(r.draft.exam).toMatchObject({
      score: 348.21,
      score_type: "TYT",
      rank_general: 3965,
      rank_institution: 67,
      rank_branch: 67,
      rank_class: 4,
      participants_general: 9024,
      participants_institution: 190,
      participants_branch: 190,
      participants_class: 15,
      osym_equivalent_ranks: { "2023": 194807, "2024": 189440, "2025": 163410 },
    });
    expect(r.draft.exam.score_coefficient_note).toContain("2025 yılına ait");
  });

  it("son 6 sınav tablosu", () => {
    expect(r.draft.history).toHaveLength(6);
    expect(
      r.draft.history.map((h) => [h.exam_date, h.exam_name, h.total_net, h.rank_general, h.participants_general]),
    ).toEqual([
      ["2026-08-29", "BİLGİ SARMAL YILDIZLAR YARIŞIYOR TYT", 66.75, 11572, 28970],
      ["2026-09-11", "ÇAP TYT-0", 48.5, 13753, 21855],
      ["2026-09-18", "ÖZDEBİR İLK PROVA TYT", 54.75, 35796, 68913],
      ["2026-09-25", "TOPRAK TYT-1", 64.75, 14769, 37254],
      ["2026-10-05", "4K TG TYT-1", 57, 8758, 17055],
      ["2026-10-09", "MİKROORİJİNAL TYT-1", 71.25, 3965, 9024],
    ]);
    expect(r.draft.history[4].subject_nets).toMatchObject({
      TYT_MAT_M: 16,
      TYT_GEO: -0.75,
      TYT_BIO: -0.75,
      TYT_FEN: 0.75,
    });
    expect(r.draft.history.filter((h) => h.is_current).map((h) => h.row_no)).toEqual([6]);
  });

  it("konu analizi: 120 soru, ders sonuçlarıyla tutarlı", () => {
    expect(r.draft.questions).toHaveLength(120);
    const q = (code: string, no: number) =>
      r.draft.questions.find((x) => x.subject_code === code && x.question_no === no);
    expect(q("TYT_TR", 4)).toMatchObject({
      topic_name: "Cümleye Sözcük Yerleştir…",
      correct_answer: "A",
      student_answer: "C",
      outcome: "wrong",
    });
    expect(q("TYT_TR", 3)).toMatchObject({ topic_name: "Çekim Ekleri", student_answer: null, outcome: "blank" });
    expect(q("TYT_TR", 21)?.topic_name).toBe("Paragrafın Ana Düşüncesi");
    expect(q("TYT_MAT_M", 6)?.topic_name).toBe("Tek Çift Sayılar");
    expect(q("TYT_MAT_M", 8)).toMatchObject({ topic_name: "Oran-Orantı", outcome: "blank" });
    expect(q("TYT_GEO", 40)).toMatchObject({ topic_name: "Kare", correct_answer: "C", student_answer: "B", outcome: "wrong" });
    expect(q("TYT_FEL", 11)).toMatchObject({ outcome: "wrong" });
    expect(q("TYT_BIO", 20)).toMatchObject({ topic_name: "Hücre Zarından Madde G…", outcome: "correct" });
  });

  it("tutarlılık kontrollerinden hatasız geçer", () => {
    expect(validateDraft(r.draft, { today: "2026-10-12" })).toEqual([]);
  });
});
