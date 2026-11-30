import { describe, expect, it } from "vitest";
import { LIGATURE_PLACEHOLDER as L, normalizeName, resolveLigatures, trLower } from "@/lib/domain/text";

describe("ligatür çözümü", () => {
  it.each([
    [`Matema${L}k`, "Matematik"],
    [`Oran-Oran${L}`, "Oran-Orantı"],
    [`Tek Çi${L} Sayılar`, "Tek Çift Sayılar"],
    [`Paragra${L}a Cümle Yoruml…`, "Paragrafta Cümle Yoruml…"],
    [`Paragra${L}n Ana Düşüncesi`, "Paragrafın Ana Düşüncesi"],
    [`Paragra${L} İki Parçaya`, "Paragrafı İki Parçaya"],
    [`Bi${L}şik`, "Bitişik"],
    [`Ayırma ve Saflaş${L}rma`, "Ayırma ve Saflaştırma"],
    [`Kuvve${L}`, "Kuvveti"],
    ["Ligatürsüz metin", "Ligatürsüz metin"],
  ])("%s → %s", (input, expected) => {
    expect(resolveLigatures(input)).toBe(expected);
  });
});

describe("normalizasyon", () => {
  it("Türkçe küçük harf", () => {
    expect(trLower("İSTANBUL IĞDIR")).toBe("istanbul ığdır");
  });
  it("ad normalizasyonu", () => {
    expect(normalizeName("  MİKROORİJİNAL  TYT-1… ")).toBe("mikroorijinal tyt 1");
  });
});

describe("tamlayan eki", () => {
  it.each([
    ["Ece", "Ece'nin"],
    ["Ahmet", "Ahmet'in"],
    ["Duru", "Duru'nun"],
    ["Gül", "Gül'ün"],
    ["Ayşe", "Ayşe'nin"],
    ["Kaan", "Kaan'ın"],
    ["Toprak", "Toprak'ın"],
    ["Umut", "Umut'un"],
  ])("%s → %s", async (name, expected) => {
    const { genitive } = await import("@/lib/domain/text");
    expect(genitive(name)).toBe(expected);
  });
});
