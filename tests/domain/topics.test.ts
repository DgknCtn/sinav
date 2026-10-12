import { describe, expect, it } from "vitest";
import { matchTopic, type KnownTopic } from "@/lib/domain/topics";

const topics: KnownTopic[] = [
  { id: "1", subject_code: "TYT_TR", name: "Paragrafta Cümle Yorumlama", aliases: [] },
  { id: "2", subject_code: "TYT_TR", name: "Paragrafın Ana Düşüncesi", aliases: [] },
  { id: "3", subject_code: "TYT_MAT_M", name: "Oran-Orantı", aliases: [] },
  { id: "4", subject_code: "TYT_TR", name: "Cümleye Sözcük Yerleştir…", aliases: [] },
];

describe("konu eşleştirme", () => {
  it("tam eşleşme (büyük/küçük harf ve noktalama farkı)", () => {
    expect(matchTopic("TYT_MAT_M", "oran orantı", topics)?.id).toBe("3");
  });
  it("kesik etiket önek eşleşmesi", () => {
    expect(matchTopic("TYT_TR", "Paragrafta Cümle Yoruml…", topics)?.id).toBe("1");
  });
  it("katalogdaki kesik ad, gelen tam etiketle eşleşir", () => {
    expect(matchTopic("TYT_TR", "Cümleye Sözcük Yerleştirme", topics)?.id).toBe("4");
  });
  it("farklı ders eşleşmez", () => {
    expect(matchTopic("TYT_GEO", "Oran-Orantı", topics)).toBeNull();
  });
  it("bilinmeyen konu", () => {
    expect(matchTopic("TYT_TR", "Ses Bilgisi", topics)).toBeNull();
  });
});
