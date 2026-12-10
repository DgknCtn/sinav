import { describe, expect, it } from "vitest";
import { isSyncDue, MAX_IMPORTS_PER_RUN, planSync, reportWaitExpired } from "@/lib/sources/plan";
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

  it("listede karne bağlantısı olmayan sınav da içe aktarılır (karne istek üzerine üretilir); TYT/AYT dışı yok sayılır", () => {
    const plan = planSync([ex("6", "2026-12-08", "ORİJİNAL TG TYT-1", "TYT", false), ex("8", "2026-11-30", "LGS", null)], new Set(), [], "2026-12-10");
    expect(plan.importNow.map((e) => e.externalId)).toEqual(["6"]);
  });

  it("bir çalışmada en fazla 4 karne; kalanı sonraki saate", () => {
    const many = Array.from({ length: 7 }, (_, i) => ex(String(i), `2026-09-0${i + 1}`, `D${i}`));
    const plan = planSync(many, new Set(), [], "2026-12-03");
    expect(plan.importNow).toHaveLength(MAX_IMPORTS_PER_RUN);
    expect(plan.backlog).toBe(3);
  });
});

describe("karne bekleme süresi", () => {
  it("21 günü geçen karnesiz sınav bırakılır", () => {
    expect(reportWaitExpired("2026-12-01", "2026-12-10")).toBe(false);
    expect(reportWaitExpired("2026-11-01", "2026-12-10")).toBe(true);
  });
});

describe("senkron zamanı (12.00, 16.00, 20.00)", () => {
  const c = (o: Partial<{ status: string; last_run_at: string | null; has_backlog: boolean }> = {}) => ({ status: "active", last_run_at: "2026-12-10T07:24:00Z", has_backlog: false, ...o });
  const at = (date: string, hour: number) => ({ date, hour });

  it("ilk kez hemen", () => {
    expect(isSyncDue(c({ last_run_at: null }), at("2026-12-10", 9), null)).toBe(true);
  });

  it("sabah elle kontrol, öğlen ve akşam kontrollerini engellemez", () => {
    // 10.24'te "Şimdi kontrol et"
    const manual = at("2026-12-10", 10);
    expect(isSyncDue(c(), at("2026-12-10", 11), manual)).toBe(false);
    expect(isSyncDue(c(), at("2026-12-10", 12), manual)).toBe(true);
    expect(isSyncDue(c(), at("2026-12-10", 20), at("2026-12-10", 16))).toBe(true);
    expect(isSyncDue(c(), at("2026-12-10", 21), at("2026-12-10", 20))).toBe(false);
  });

  it("gece yarısından sonra ilk kontrol öğlen; dünkü son kontrol sabahı tetiklemez", () => {
    expect(isSyncDue(c(), at("2026-12-11", 8), at("2026-12-10", 20))).toBe(false);
    expect(isSyncDue(c(), at("2026-12-11", 12), at("2026-12-10", 20))).toBe(true);
  });

  it("iş kaldıysa saat başı devam; kimlik hatasında durur", () => {
    expect(isSyncDue(c({ has_backlog: true }), at("2026-12-10", 10), at("2026-12-10", 10))).toBe(true);
    expect(isSyncDue(c({ status: "auth_failed", last_run_at: null }), at("2026-12-10", 21), null)).toBe(false);
  });
});
