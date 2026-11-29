import { getDocumentProxy } from "unpdf";

export type TextItem = { x: number; y: number; w: number; str: string };
/** Bitişik metin öğelerinin birleştirilmiş hali (tablo hücresi). */
export type Cell = { x: number; x2: number; text: string };
export type Line = { y: number; cells: Cell[] };
export type PageText = { page: number; width: number; height: number; items: TextItem[] };

export class PdfReadError extends Error {
  constructor(
    public readonly code: "encrypted" | "corrupt" | "no_text" | "too_many_pages" | "timeout",
    message: string,
  ) {
    super(message);
  }
}

/** Edesis raporları birkaç sayfadır; güvenilmeyen dosyada pdf.js'e sınırsız iş yaptırılmaz. */
export const MAX_PDF_PAGES = 10;
export const PDF_PARSE_TIMEOUT_MS = 15_000;

/** PDF'deki metin öğelerini koordinatlarıyla çıkarır (y: sayfanın üstünden). OCR yapılmaz. */
export async function extractPages(data: Uint8Array, timeoutMs = PDF_PARSE_TIMEOUT_MS): Promise<PageText[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new PdfReadError("timeout", "PDF işlenirken zaman aşımı oluştu; dosya beklenenden karmaşık olabilir.")),
      timeoutMs,
    );
  });
  try {
    return await Promise.race([readPages(data), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function readPages(data: Uint8Array): Promise<PageText[]> {
  let pdf;
  try {
    // pdf.js veriyi devralır; çağıranın tamponunu korumak için kopya verilir
    pdf = await getDocumentProxy(new Uint8Array(data), {
      isEvalSupported: false,
      disableFontFace: true,
      stopAtErrors: false,
    });
  } catch (e) {
    const name = (e as { name?: string })?.name ?? "";
    if (name === "PasswordException") {
      throw new PdfReadError("encrypted", "PDF parola korumalı.");
    }
    throw new PdfReadError("corrupt", "PDF açılamadı; dosya bozuk olabilir.");
  }

  if (pdf.numPages > MAX_PDF_PAGES) {
    await pdf.destroy();
    throw new PdfReadError(
      "too_many_pages",
      `PDF ${pdf.numPages} sayfa; deneme sonuç raporu en fazla ${MAX_PDF_PAGES} sayfa olabilir.`,
    );
  }

  const pages: PageText[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: TextItem[] = [];
    for (const raw of content.items) {
      if (!("str" in raw) || raw.str === "") continue;
      items.push({
        x: raw.transform[4],
        y: viewport.height - raw.transform[5],
        w: raw.width,
        str: raw.str,
      });
    }
    pages.push({ page: p, width: viewport.width, height: viewport.height, items });
  }
  await pdf.destroy();

  const textLength = pages.reduce(
    (n, pg) => n + pg.items.reduce((m, it) => m + it.str.trim().length, 0),
    0,
  );
  if (textLength < 50) {
    throw new PdfReadError(
      "no_text",
      "PDF'de okunabilir metin bulunamadı; taranmış (görüntü) bir dosya olabilir.",
    );
  }
  return pages;
}

const ROW_TOLERANCE = 2.5;
const JOIN_GAP = 1.5;

/** Öğeleri satırlara, satır içindeki bitişik öğeleri hücrelere gruplar. */
export function toLines(items: TextItem[]): Line[] {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: { y: number; items: TextItem[] }[] = [];
  for (const it of sorted) {
    const row = rows.find((r) => Math.abs(r.y - it.y) <= ROW_TOLERANCE);
    if (row) row.items.push(it);
    else rows.push({ y: it.y, items: [it] });
  }
  return rows
    .sort((a, b) => a.y - b.y)
    .map((r) => ({ y: r.y, cells: toCells(r.items) }))
    .filter((l) => l.cells.length > 0);
}

function toCells(items: TextItem[]): Cell[] {
  // Yalnızca boşluktan oluşan öğeler hücre ayırıcıdır, birleştirilmez.
  const sorted = [...items].filter((it) => it.str.trim() !== "").sort((a, b) => a.x - b.x);
  const cells: Cell[] = [];
  for (const it of sorted) {
    const last = cells.at(-1);
    if (last && it.x - last.x2 <= JOIN_GAP) {
      last.text += it.str;
      last.x2 = Math.max(last.x2, it.x + it.w);
    } else {
      cells.push({ x: it.x, x2: it.x + it.w, text: it.str });
    }
  }
  return cells
    .map((c) => ({ ...c, text: c.text.replace(/[ \t]+/g, " ").trim() }))
    .filter((c) => c.text !== "" && c.text !== "\u0000");
}

export function lineText(line: Line): string {
  return line.cells.map((c) => c.text).join(" ");
}

export function center(c: Cell): number {
  return (c.x + c.x2) / 2;
}

/** Hücreyi, merkezine en yakın sütun başlığına atar. */
export function nearestColumn<T extends string>(
  cell: Cell,
  columns: { key: T; center: number }[],
  maxDistance = 25,
): T | null {
  let best: { key: T; d: number } | null = null;
  for (const col of columns) {
    const d = Math.abs(center(cell) - col.center);
    if (!best || d < best.d) best = { key: col.key, d };
  }
  return best && best.d <= maxDistance ? best.key : null;
}
