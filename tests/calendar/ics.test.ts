import { describe, expect, it } from "vitest";
import { buildCalendar, escapeText, foldLine, istanbulToUtc } from "@/lib/calendar/ics";

const base = { appUrl: "https://ornek.app", now: new Date("2026-12-04T09:00:00Z") };
const ev = (o: Partial<Parameters<typeof buildCalendar>[0]["events"][number]> = {}) => ({
  id: "11111111-1111-1111-1111-111111111111",
  exam_date: "2026-12-12",
  exam_type: "TYT" as const,
  name: "Özdebir TYT-3",
  start_time: null,
  note: null,
  updated_at: "2026-12-04T08:00:00Z",
  ...o,
});

describe("iCalendar", () => {
  it("kaçış ve katlama standarda uyar; çok baytlı karakter bölünmez", () => {
    expect(escapeText("a,b;c\\d\ne")).toBe("a\\,b\;c\\\\d\\ne");
    const long = "SUMMARY:" + "ğ".repeat(60);
    const folded = foldLine(long);
    for (const part of folded.split("\r\n")) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(long);
  });

  it("tüm gün deneme: DATE değerleri, bir önceki akşam hatırlatma, sonuç/ad yok", () => {
    const ics = buildCalendar({ ...base, events: [ev()], yks: null });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261212\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20261213\r\n");
    expect(ics).toContain("SUMMARY:TYT denemesi · Özdebir TYT-3\r\n");
    expect(ics).toContain("TRIGGER:-PT7H");
    expect(ics).toContain("UID:11111111-1111-1111-1111-111111111111@sinav-takip");
    expect(ics.split("\r\n").every((l) => !/\n/.test(l))).toBe(true);
  });

  it("saatli deneme Türkiye saatinden UTC'ye çevrilir; süre türe göre", () => {
    expect(istanbulToUtc("2026-12-12", "10:15").toISOString()).toBe("2026-12-12T07:15:00.000Z");
    const ics = buildCalendar({ ...base, events: [ev({ exam_type: "AYT", start_time: "10:15:00" })], yks: null });
    expect(ics).toContain("DTSTART:20261212T071500Z");
    expect(ics).toContain("DTEND:20261212T101500Z"); // 180 dk
  });

  it("YKS tarihi iki günlük etkinlik; tahmini ise belirtilir", () => {
    const ics = buildCalendar({ ...base, events: [], yks: { date: "2027-06-19", estimated: true } });
    expect(ics).toContain("SUMMARY:YKS (tahmini tarih)");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270619");
    expect(ics).toContain("DTEND;VALUE=DATE:20270621");
  });
});
