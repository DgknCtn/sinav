import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "@/lib/auth/redirect";

describe("safeRedirectPath", () => {
  it("uygulama içi yolları korur", () => {
    expect(safeRedirectPath("/exams")).toBe("/exams");
    expect(safeRedirectPath("/exams/compare?a=1&b=2")).toBe("/exams/compare?a=1&b=2");
    expect(safeRedirectPath("/reset-password")).toBe("/reset-password");
  });

  it.each([
    ["boş", ""],
    ["tanımsız", undefined],
    ["göreli", "exams"],
    ["protokolsüz dış adres", "//evil.com"],
    ["ters eğik çizgi", "/\\evil.com"],
    ["sekme ile gizlenmiş", "/\t/evil.com"],
    ["tam adres", "https://evil.com"],
    ["javascript", "javascript:alert(1)"],
  ])("%s yolu reddedilir", (_label, input) => {
    expect(safeRedirectPath(input)).toBe("/");
  });
});
