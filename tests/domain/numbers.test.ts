import { describe, expect, it } from "vitest";
import { parseTrDate, parseTrInt, parseTrNumber } from "@/lib/domain/numbers";
import { computeNet } from "@/lib/domain/net";

describe("Türkçe sayı biçimi", () => {
  it.each([
    ["28,00", 28],
    ["-0,75", -0.75],
    ["3.965", 3965],
    ["194.807", 194807],
    ["348,21", 348.21],
    ["1.234,5", 1234.5],
    ["", null],
    ["-", null],
    ["abc", null],
  ])("%s → %s", (raw, expected) => {
    expect(parseTrNumber(raw)).toBe(expected);
  });

  it("boş değer", () => {
    expect(parseTrNumber(null)).toBeNull();
  });

  it("tam sayı ayrıştırma ondalıklıyı reddeder", () => {
    expect(parseTrInt("12")).toBe(12);
    expect(parseTrInt("12,5")).toBeNull();
  });

  it("tarih", () => {
    expect(parseTrDate("09.10.2026")).toBe("2026-10-09");
    expect(parseTrDate("31.02.2026")).toBeNull();
    expect(parseTrDate("2026-10-09")).toBeNull();
  });
});

describe("net hesabı", () => {
  it("4 yanlış 1 doğruyu götürür", () => {
    expect(computeNet(30, 8)).toBe(28);
    expect(computeNet(0, 3)).toBe(-0.75);
    expect(computeNet(null, 3)).toBeNull();
  });
});
