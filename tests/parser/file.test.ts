import { describe, expect, it } from "vitest";
import { checkPdfBytes, safeFilename } from "@/lib/parser/file";
import { extractPages, PdfReadError } from "@/lib/parser/pdf-text";

const enc = (s: string) => new TextEncoder().encode(s);

describe("dosya doğrulama", () => {
  it("boş dosya", () => {
    expect(checkPdfBytes(new Uint8Array())).toMatchObject({ ok: false, code: "empty" });
  });
  it("PDF olmayan içerik (uzantıdan bağımsız)", () => {
    expect(checkPdfBytes(enc("PK zip arşivi"))).toMatchObject({ ok: false, code: "not_pdf" });
  });
  it("şifreli PDF", () => {
    expect(checkPdfBytes(enc("%PDF-1.7\ntrailer << /Encrypt 5 0 R >>"))).toMatchObject({
      ok: false,
      code: "encrypted",
    });
  });
  it("15 MB sınırı", () => {
    expect(checkPdfBytes(new Uint8Array(15 * 1024 * 1024 + 1))).toMatchObject({ ok: false, code: "too_large" });
  });
  it("geçerli başlık → checksum", () => {
    const r = checkPdfBytes(enc("%PDF-1.4\n"));
    expect(r.ok && r.checksum).toMatch(/^[a-f0-9]{64}$/);
  });
  it("bozuk PDF açılamaz", async () => {
    await expect(extractPages(enc("%PDF-1.4\nbozuk içerik"))).rejects.toBeInstanceOf(PdfReadError);
  });
  it("güvenli dosya adı", () => {
    expect(safeFilename("../../etc/Sinav Sonucu (1).pdf")).toBe("Sinav-Sonucu-1.pdf");
    expect(safeFilename("rapor")).toBe("rapor.pdf");
  });
});
