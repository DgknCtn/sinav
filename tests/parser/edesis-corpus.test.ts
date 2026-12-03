import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseEdesisPdf } from "@/lib/parser/edesis";
import { validateDraft } from "@/lib/parser/validate";

/*
 * Gerçek karne derlemi: tests/fixtures/private/ (git dışı, kişisel veri). expected.json
 * Edesis portalının kendi verisinden (tür, tarih, toplam net) üretilir. Klasör yoksa atlanır.
 */
const DIR = "tests/fixtures/private";
const EXPECTED = `${DIR}/expected.json`;
const expected: Record<string, { type: string; date: string; total_net: number }> = existsSync(EXPECTED)
  ? JSON.parse(readFileSync(EXPECTED, "utf8"))
  : {};

describe.skipIf(!Object.keys(expected).length)("gerçek Edesis karneleri (portal verisiyle karşılaştırma)", () => {
  it.each(Object.entries(expected))("%s", async (file, want) => {
    const r = await parseEdesisPdf(new Uint8Array(readFileSync(`${DIR}/${file}`)));
    expect(r.template).not.toBe("unknown");
    expect(r.warnings).toEqual([]);
    expect(r.draft.exam).toMatchObject({ exam_type: want.type, exam_date: want.date, total_net: want.total_net });
    expect(r.draft.exam.exam_name).toBeTruthy();
    expect(validateDraft(r.draft).map((i) => `${i.level}: ${i.message}`)).toEqual([]);
    // Konu analizi ders tablosuyla aynı soru sayısında
    expect(r.draft.questions.length).toBe(r.draft.exam.question_count);
  }, 60000);
});
