import { describe, expect, it } from "vitest";
import { isDeleteConfirmation } from "@/lib/account/confirm";
import { goalProgress } from "@/lib/analytics/goals";
import { computeTopicSignals, shouldReopen, type QuestionFact } from "@/lib/analytics/recommendations";
import type { ExamRow } from "@/lib/data/types";
import { inferAytScoreType, manualDraft, recalcManual } from "@/lib/import/manual";
import { namesLikelySame } from "@/lib/parser/edesis";
import { todayInIstanbul } from "@/lib/parser/validate";
import { fetchAllRows } from "@/lib/supabase/paginate";

const fact = (exam_id: string, exam_date: string, subject_code: string, topic_id: string, outcome: QuestionFact["outcome"]): QuestionFact => ({
  exam_id,
  exam_date,
  subject_code,
  topic_id,
  outcome,
});

describe("konu önerileri (topic-rule-v2)", () => {
  it("TYT ve AYT pencereleri ayrıdır: AYT denemeleri TYT penceresini daraltmaz", () => {
    const tyt = ["01", "02", "03", "04", "05"].map((d, i) => fact(`t${i}`, `2026-03-${d}`, "TYT_MAT_M", "oran", "wrong"));
    // Daha yeni 5 AYT denemesi
    const ayt = ["10", "11", "12", "13", "14"].map((d, i) => fact(`a${i}`, `2026-03-${d}`, "AYT_MAT_M", "turev", "correct"));
    const signals = computeTopicSignals([...tyt, ...ayt]);
    const oran = signals.find((s) => s.topic_id === "oran");
    expect(oran?.exams).toBe(5);
  });

  it("'en son denemede kaçırıldı' gerçekten en son denemeye bakar", () => {
    const facts = [
      fact("e1", "2026-04-01", "TYT_FIZ", "hareket", "wrong"),
      fact("e2", "2026-04-08", "TYT_FIZ", "hareket", "wrong"),
      // En son deneme bu konuyu içermiyor
      fact("e3", "2026-04-15", "TYT_FIZ", "optik", "correct"),
    ];
    const s = computeTopicSignals(facts).find((x) => x.topic_id === "hareket")!;
    expect(s.missedInLatest).toBe(false);
    expect(s.reason).not.toContain("Son denemede");
    expect(s.lastMissedDate).toBe("2026-04-08");
  });

  it("tamamlanan öneri yalnızca tamamlandıktan sonraki denemede kaçırılırsa yeniden açılır", () => {
    const signal = computeTopicSignals([
      fact("e1", "2026-05-01", "TYT_KIM", "mol", "wrong"),
      fact("e2", "2026-05-20", "TYT_KIM", "mol", "wrong"),
    ])[0];
    const prev = { id: "r", topic_id: "mol", status: "completed" as const, status_set_by_user: true, status_changed_at: "2026-05-10T12:00:00Z" };
    expect(shouldReopen(prev, signal)).toBe(true);
    expect(shouldReopen({ ...prev, status_changed_at: "2026-05-25T12:00:00Z" }, signal)).toBe(false);
    expect(shouldReopen({ ...prev, status: "postponed" }, signal)).toBe(false);
  });
});

describe("elle AYT girişi", () => {
  it("SAY öğrencisi yalnızca Matematik ve Fen girince toplam net hesaplanır", () => {
    const d = manualDraft("AYT");
    const set = (code: string, c: number, w: number) => {
      const row = d.subjects.find((s) => s.subject_code === code)!;
      row.correct_count = c;
      row.incorrect_count = w;
    };
    set("AYT_MAT_M", 20, 4);
    set("AYT_GEO", 6, 2);
    set("AYT_FIZ", 8, 4);
    set("AYT_KIM", 7, 2);
    set("AYT_BIO", 6, 4);
    const r = recalcManual(d);
    // Matematik: 26 - 6/4 = 24.5, Fen: 21 - 10/4 = 18.5
    expect(r.exam.total_net).toBe(43);
    expect(r.exam.question_count).toBe(80);
    expect(r.exam.score_type).toBe("SAY");
  });

  it("puan türü girilen testlerden çıkarılır", () => {
    expect(inferAytScoreType(["AYT_MAT", "AYT_FEN"])).toBe("SAY");
    expect(inferAytScoreType(["AYT_MAT", "AYT_TDE_SOS1"])).toBe("EA");
    expect(inferAytScoreType(["AYT_TDE_SOS1", "AYT_SOS2"])).toBe("SÖZ");
    expect(inferAytScoreType(["AYT_MAT"])).toBeNull();
    expect(inferAytScoreType(["AYT_MAT", "AYT_FEN", "AYT_TDE_SOS1"])).toBeNull();
  });

  it("hiç test girilmezse toplam net boş kalır (0 sayılmaz)", () => {
    expect(recalcManual(manualDraft("AYT")).exam.total_net).toBeNull();
  });
});

describe("mükerrer adı eşleştirme", () => {
  it("kesik adı eşleştirir ama 'Deneme 1' ile 'Deneme 10'u ayırır", () => {
    expect(namesLikelySame("MİKROORİJİNAL TYT-1", "MİKROORİJİNAL TY…")).toBe(true);
    expect(namesLikelySame("Deneme 1", "Deneme 10")).toBe(false);
    expect(namesLikelySame("Deneme 1", "Deneme 1 (Tekrar)")).toBe(true);
  });
});

describe("tarih ve onay yardımcıları", () => {
  it("bugün Türkiye saatine göredir", () => {
    // 2026-10-09 23:30 UTC = 2026-10-10 02:30 İstanbul
    expect(todayInIstanbul(new Date("2026-10-09T23:30:00Z"))).toBe("2026-10-10");
  });

  it.each(["SİL", "SIL", "sil", "Sil", " sil "])("'%s' silme onayı sayılır", (v) => {
    expect(isDeleteConfirmation(v)).toBe(true);
  });

  it.each(["", "SİLL", "delete", null])("'%s' silme onayı sayılmaz", (v) => {
    expect(isDeleteConfirmation(v)).toBe(false);
  });
});

describe("hedef mesafesi", () => {
  const exam = (id: string, date: string, osym: Record<string, number> | null): ExamRow =>
    ({
      id,
      exam_type: "TYT",
      exam_name: id,
      exam_date: date,
      rank_general: 1000,
      participants_general: 10000,
      osym_equivalent_ranks: osym,
      score_details: null,
      score_type: "TYT",
    }) as unknown as ExamRow;

  it("son denemede ÖSYM eşdeğeri yoksa en son bulunan denemeden hesaplanır", () => {
    const p = goalProgress({ score_type: "TYT", target_rank: 5000 }, [exam("eski", "2026-01-01", { "2025": 6000 }), exam("yeni", "2026-02-01", null)]);
    expect(p.distance).toBe(1000);
    expect(p.latest?.examName).toBe("yeni");
    expect(p.latest?.osymFrom?.examName).toBe("eski");
    expect(p.note).toContain("eski");
  });
});

describe("sayfalı okuma", () => {
  it("1000 satır sınırını aşan veriyi eksiksiz okur", async () => {
    const all = Array.from({ length: 2345 }, (_, i) => i);
    const rows = await fetchAllRows((from, to) => Promise.resolve({ data: all.slice(from, to + 1), error: null }));
    expect(rows).toHaveLength(2345);
  });

  it("hata olursa yarım veri döndürmez", async () => {
    await expect(fetchAllRows(() => Promise.resolve({ data: null, error: new Error("x") }))).rejects.toThrow("x");
  });
});

describe("konu haritası", () => {
  it("kaçırma oranı yanlış + boştur; ölçek 5 eşit adım", async () => {
    const { heatStep, missRate } = await import("@/lib/analytics/topics");
    expect(missRate({ questions: 10, wrong: 3, blank: 2 })).toBe(0.5);
    expect(missRate({ questions: 0, wrong: 0, blank: 0 })).toBe(0);
    expect([0, 0.19, 0.2, 0.59, 0.6, 0.99, 1].map(heatStep)).toEqual([0, 0, 1, 2, 3, 4, 4]);
  });

  it("dersler müfredat sırasında, konular en çok kaçırılandan aza", async () => {
    const { heatmapGroups } = await import("@/lib/analytics/topics");
    const row = (topic_id: string, subject_code: string, questions: number, wrong: number) =>
      ({ topic_id, name: topic_id, subject_code, questions, correct: questions - wrong, wrong, blank: 0, accuracy: 0, exams: 1, lastSeen: "2026-01-01", byExam: {} });
    const groups = heatmapGroups(
      [row("oran", "TYT_MAT_M", 10, 2), row("paragraf", "TYT_TR", 10, 1), row("problem", "TYT_MAT_M", 10, 7)],
      ["TYT_TR", "TYT_MAT_M"],
    );
    expect(groups.map((g) => g.subject_code)).toEqual(["TYT_TR", "TYT_MAT_M"]);
    expect(groups[1].topics.map((t) => [t.topic_id, t.step])).toEqual([["problem", 3], ["oran", 1]]);
  });
});
