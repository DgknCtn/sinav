import { describe, expect, it } from "vitest";
import { isSyncDue, MAX_IMPORTS_PER_RUN, planSync } from "@/lib/sources/plan";
import type { SourceExam } from "@/lib/sources/types";

const ex = (id: string, date: string, name: string, type: "TYT" | "AYT" | null = "TYT", report = true): SourceExam => ({
  externalId: id, date, name, type, totalNet: 60, reportUrl: report ? `https://sinavzacdn.azureedge.net/files/x/${id}.pdf` : null,
});

describe("senkron planı", () => {
  it("görülenleri ve uygulamada kayıtlı olanları atlar; eskiden yeniye içe aktarır", () => {
    const plan = planSync(
      [ex("3", "2026-11-19", "ADAY TYT-1"), ex("1", "2026-10-09", "MİKROORİJİNAL TYT-1"), ex("2", "2026-10-21", "ÖZDEBİR TYT-1"), ex("9", "2026-10-01", "Eski")],
      new Set(["9"]),
      [{ exam_date: "2026-10-09", exam_type: "TYT", exam_name: "MİKROORİJİNAL TY…" }],
      "2026-12-03",
    );
    expect(plan.existing.map((e) => e.externalId)).toEqual(["1"]);
    expect(plan.importNow.map((e) => e.externalId)).toEqual(["2", "3"]);
  });

  it("aynı gün aynı ad ama farklı tür ayrı sınavdır", () => {
    const plan = planSync([ex("5", "2026-10-21", "ÖZDEBİR AYT-1", "AYT")], new Set(), [{ exam_date: "2026-10-21", exam_type: "TYT", exam_name: "ÖZDEBİR AYT-1" }], "2026-12-03");
    expect(plan.importNow).toHaveLength(1);
  });

  it("karnesi yayımlanmamış sınav beklenir, 21 günü geçince bırakılır; TYT/AYT dışı yok sayılır", () => {
    const plan = planSync(
      [ex("6", "2026-11-30", "Yeni", "TYT", false), ex("7", "2026-10-01", "Eski", "TYT", false), ex("8", "2026-11-30", "LGS", null)],
      new Set(),
      [],
      "2026-12-03",
    );
    expect(plan.importNow).toEqual([]);
    expect(plan.noReport.map((e) => e.externalId)).toEqual(["7"]);
  });

  it("bir çalışmada en fazla 4 karne; kalanı sonraki saate", () => {
    const many = Array.from({ length: 7 }, (_, i) => ex(String(i), `2026-09-0${i + 1}`, `D${i}`));
    const plan = planSync(many, new Set(), [], "2026-12-03");
    expect(plan.importNow).toHaveLength(MAX_IMPORTS_PER_RUN);
    expect(plan.backlog).toBe(3);
  });
});

describe("senkron zamanı", () => {
  const c = (o: Partial<{ status: string; last_run_at: string | null; has_backlog: boolean }> = {}) => ({ status: "active", last_run_at: "2026-12-02T17:00:00Z", has_backlog: false, ...o });
  it("ilk kez hemen; sonra günde bir kez 20.00'den sonra", () => {
    expect(isSyncDue(c({ last_run_at: null }), { date: "2026-12-03", hour: 9 }, null)).toBe(true);
    expect(isSyncDue(c(), { date: "2026-12-03", hour: 19 }, "2026-12-02")).toBe(false);
    expect(isSyncDue(c(), { date: "2026-12-03", hour: 20 }, "2026-12-02")).toBe(true);
    expect(isSyncDue(c(), { date: "2026-12-03", hour: 22 }, "2026-12-03")).toBe(false);
  });
  it("iş kaldıysa saat başı devam; kimlik hatasında durur", () => {
    expect(isSyncDue(c({ has_backlog: true }), { date: "2026-12-03", hour: 10 }, "2026-12-03")).toBe(true);
    expect(isSyncDue(c({ status: "auth_failed", last_run_at: null }), { date: "2026-12-03", hour: 21 }, null)).toBe(false);
  });
});
