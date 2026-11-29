import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const render = (el: Parameters<typeof renderToString>[0]) => renderToString(el).replace(/<!-- -->/g, "");

// Server action modülleri test ortamında yüklenmez
vi.mock("@/lib/import/actions", () => ({ confirmImportAction: vi.fn(), cancelImportAction: vi.fn() }));
vi.mock("@/lib/exams/actions", () => ({ updateExamAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const FIXTURE = "tests/fixtures/private/tyt-mikroorijinal-2026-10-09.pdf";

describe("doğrulama ekranı", () => {
  it("elle giriş şablonu render edilir", async () => {
    const { ImportReview } = await import("@/components/import/import-review");
    const { manualDraft } = await import("@/lib/import/manual");
    const html = render(
      createElement(ImportReview, {
        importId: "00000000-0000-0000-0000-000000000000",
        sourceKind: "manual",
        initialDraft: manualDraft("AYT"),
        confidence: {},
        parserWarnings: [],
        duplicates: null,
        pdfUrl: null,
        filename: null,
      }),
    );
    expect(html).toContain("Türk Dili ve Edebiyatı");
    expect(html).toContain("Sınav adı gerekli.");
  });

  it("elle TYT girişinde alt dersi olmayan Türkçe girilebilir, gruplar otomatik toplanır", async () => {
    const { ImportReview } = await import("@/components/import/import-review");
    const { manualDraft } = await import("@/lib/import/manual");
    const html = render(
      createElement(ImportReview, {
        importId: "00000000-0000-0000-0000-000000000000",
        sourceKind: "manual",
        initialDraft: manualDraft("TYT"),
        confidence: {},
        parserWarnings: [],
        duplicates: null,
        pdfUrl: null,
        filename: null,
      }),
    );
    const input = (label: string) => html.match(new RegExp(`<input[^>]*aria-label="${label}"[^>]*>`))?.[0] ?? "";
    expect(input("Türkçe D")).not.toMatch(/readonly/i);
    expect(input("Fizik D")).not.toMatch(/readonly/i);
    // Fen Bilimleri alt derslerden toplanır
    expect(input("Fen Bilimleri D")).toMatch(/readonly/i);
  });

  it.skipIf(!existsSync(FIXTURE))("gerçek PDF taslağı, mükerrer ve özet kayıt uyarılarıyla render edilir", async () => {
    const { ImportReview } = await import("@/components/import/import-review");
    const { parseEdesisPdf } = await import("@/lib/parser/edesis");
    const parsed = await parseEdesisPdf(new Uint8Array(readFileSync(FIXTURE)));
    const html = render(
      createElement(ImportReview, {
        importId: "00000000-0000-0000-0000-000000000000",
        sourceKind: "pdf",
        initialDraft: parsed.draft,
        confidence: parsed.confidence,
        parserWarnings: parsed.warnings,
        duplicates: {
          sameFile: [],
          pendingSameFile: 0,
          likely: [{ id: "x", exam_name: "MİKROORİJİNAL TYT-1", exam_date: "2026-10-09", source_kind: "pdf" }],
          upgradeCandidate: null,
          historyExisting: { 2: "y" },
        },
        pdfUrl: "https://example.test/x.pdf",
        filename: "rapor.pdf",
      }),
    );
    expect(html).toContain("Muhtemel mükerrer kayıt");
    expect(html).toContain("Konu analizi (120 soru)");
    expect(html).toContain("Rapordaki önceki sınavlar");
    expect(html).toContain("Kayıtlı");
    expect(html).toContain("Tüm tutarlılık kontrolleri geçti.");
    expect(html).toContain('title="Yüklenen PDF"');
  });
});
