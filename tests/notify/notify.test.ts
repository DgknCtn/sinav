import { describe, expect, it } from "vitest";
import type { ExamRow } from "@/lib/data/types";
import { examSavedEvents, scheduledEvents } from "@/lib/notify/detect";
import { isQuiet, msUntilQuietEnds } from "@/lib/notify/quiet";
import { deviceLabel } from "@/lib/notify/subscriptions";

const exam = (id: string, date: string, net: number, type = "TYT", rank: number | null = null) =>
  ({ id, exam_type: type, exam_name: id, exam_date: date, created_at: `${date}T10:00:00Z`, total_net: net, rank_general: rank }) as unknown as ExamRow;

describe("sınav kaydı bildirimleri", () => {
  it("yeni sonuç: net, değişim ve sıralama; ad/numara gibi kişisel bilgi yok", () => {
    const list = [exam("a", "2026-10-01", 60, "TYT", 9000), exam("b", "2026-10-08", 65.5, "TYT", 8000)];
    const [ev] = examSavedEvents(list, "b");
    expect(ev.event).toBe("result_saved");
    expect(ev.key).toBe("result-b");
    expect(ev.payload.title).toBe("Yeni TYT sonucu");
    expect(ev.payload.body).toBe("65,50 net, öncekine göre ▲ 5,50, 8.000. sıra (▲ 1.000)");
    expect(ev.payload.url).toBe("/exams/b");
  });

  it("en az 3 önceki denemeyi geçen sonuç rekordur; ilk denemeler rekor sayılmaz", () => {
    const three = [exam("a", "2026-10-01", 60), exam("b", "2026-10-02", 61), exam("c", "2026-10-03", 62)];
    expect(examSavedEvents(three, "c").map((e) => e.event)).toEqual(["result_saved"]);
    const four = [...three, exam("d", "2026-10-04", 63)];
    expect(examSavedEvents(four, "d").map((e) => e.event)).toEqual(["result_saved", "record"]);
  });

  it("üst üste 3 düşüşte yumuşak hatırlatma", () => {
    const list = [exam("a", "2026-10-01", 70), exam("b", "2026-10-02", 68), exam("c", "2026-10-03", 66), exam("d", "2026-10-04", 64)];
    const drop = examSavedEvents(list, "d").find((e) => e.event === "drop");
    expect(drop?.payload.body).toContain("çok olağan");
    expect(examSavedEvents(list.slice(0, 3), "c").some((e) => e.event === "drop")).toBe(false);
  });

  it("geçmiş tarihli deneme eklenince karşılaştırma ve rekor/düşüş üretilmez", () => {
    const list = [exam("old", "2026-09-01", 90), exam("a", "2026-10-01", 60), exam("b", "2026-10-02", 61), exam("c", "2026-10-03", 62)];
    const evs = examSavedEvents(list, "old");
    expect(evs.map((e) => e.event)).toEqual(["result_saved"]);
    expect(evs[0].payload.body).toBe("90,00 net");
  });
});

describe("zamanlanmış bildirimler (Türkiye saati)", () => {
  const stats = { exams: [{ exam_type: "TYT", exam_date: "2026-12-01", total_net: 70 }], plan: { done: 1, total: 6 } };

  it("Pazar 20.00 sonrası haftalık özet; anahtar haftaya bağlı", () => {
    // 2026-12-06 Pazar, 17:30 UTC = 20:30 İstanbul
    const evs = scheduledEvents(new Date("2026-12-06T17:30:00Z"), stats);
    expect(evs).toHaveLength(1);
    expect(evs[0].key).toBe("weekly-2026-11-30");
    expect(evs[0].payload.body).toBe("Bu hafta 1 deneme, TYT 70,00, plan 1/6.");
    expect(scheduledEvents(new Date("2026-12-06T15:30:00Z"), stats)).toHaveLength(0);
    // Çalışma günlüğü varsa özete eklenir
    const withStudy = scheduledEvents(new Date("2026-12-06T17:30:00Z"), { ...stats, studyMinutes: 380 });
    expect(withStudy[0].payload.body).toBe("Bu hafta 1 deneme, TYT 70,00, plan 1/6, çalışma 6 sa 20 dk.");
  });

  it("Perşembe akşamı plan yarısından azsa hatırlatma, değilse yok", () => {
    const thu = new Date("2026-12-03T16:30:00Z"); // 19:30 İstanbul
    expect(scheduledEvents(thu, stats).map((e) => e.event)).toEqual(["plan_behind"]);
    expect(scheduledEvents(thu, { ...stats, plan: { done: 3, total: 6 } })).toHaveLength(0);
    expect(scheduledEvents(thu, { ...stats, plan: { done: 0, total: 0 } })).toHaveLength(0);
  });
});

describe("sessiz saatler", () => {
  it("gece yarısını aşan aralık", () => {
    expect(isQuiet(new Date("2026-12-03T20:30:00Z"), "22:00", "08:00")).toBe(true); // 23:30
    expect(isQuiet(new Date("2026-12-03T03:00:00Z"), "22:00", "08:00")).toBe(true); // 06:00
    expect(isQuiet(new Date("2026-12-03T09:00:00Z"), "22:00", "08:00")).toBe(false); // 12:00
    expect(isQuiet(new Date("2026-12-03T09:00:00Z"), "08:00", "08:00")).toBe(false);
  });

  it("erteleme sessiz saat bitimine kadardır", () => {
    expect(msUntilQuietEnds(new Date("2026-12-03T20:30:00Z"), "08:00")).toBe(8.5 * 3600_000);
  });
});

describe("cihaz adı", () => {
  it("kişisel olmayan kısa ad", () => {
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36")).toBe("Android · Chrome");
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1")).toBe("iPhone/iPad · Safari");
    expect(deviceLabel(null)).toBe("Bilinmeyen cihaz");
  });
});
