import { createHash } from "node:crypto";

// PRD 15 MB varsaydı; gerçek Edesis raporu ~120 KB ve Vercel istek gövdesi 4,5 MB ile sınırlı.
export const MAX_PDF_BYTES = 4 * 1024 * 1024;

export type FileCheck =
  | { ok: true; checksum: string }
  | { ok: false; code: "empty" | "too_large" | "not_pdf" | "encrypted"; message: string };

/** İçeriğe bakarak PDF doğrulaması (uzantıya veya MIME türüne güvenilmez). */
export function checkPdfBytes(bytes: Uint8Array): FileCheck {
  if (bytes.byteLength === 0) return { ok: false, code: "empty", message: "Dosya boş." };
  if (bytes.byteLength > MAX_PDF_BYTES) {
    return { ok: false, code: "too_large", message: "Dosya 4 MB sınırını aşıyor." };
  }
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  if (!head.includes("%PDF-")) {
    return { ok: false, code: "not_pdf", message: "Yüklenen dosya geçerli bir PDF değil." };
  }
  const tail = new TextDecoder("latin1").decode(bytes.subarray(Math.max(0, bytes.byteLength - 4096)));
  if (/\/Encrypt\s/.test(tail) || /\/Encrypt\s*\d+\s+\d+\s+R/.test(head)) {
    return { ok: false, code: "encrypted", message: "PDF parola korumalı; korumasız bir dosya yükleyin." };
  }
  return { ok: true, checksum: sha256(bytes) };
}

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Depolama için güvenli dosya adı (yalnızca gösterim amaçlı saklanır). */
export function safeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "sinav.pdf";
  const cleaned = base
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 120);
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned || "sinav"}.pdf`;
}
