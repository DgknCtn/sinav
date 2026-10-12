/** "28,00" → 28, "-0,75" → -0.75, "3.965" → 3965, "348,21" → 348.21 */
export function parseTrNumber(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const s = raw.trim().replace(/\s+/g, "").replace(/[−–]/g, "-");
  if (!s || s === "-" || s === "+") return null;
  if (!/^-?[\d.]+(,\d+)?$/.test(s)) return null;
  const n = Number(s.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function parseTrInt(raw: string | null | undefined): number | null {
  const n = parseTrNumber(raw);
  return n != null && Number.isInteger(n) ? n : null;
}

/** "09.10.2026" → "2026-10-09" (geçersiz tarih → null) */
export function parseTrDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const iso = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCDate() !== Number(d) ||
    date.getUTCMonth() + 1 !== Number(mo)
  ) {
    return null;
  }
  return iso;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const nf2 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });

export function formatNet(n: number | null | undefined): string {
  return n == null ? "—" : nf2.format(n);
}

export function formatInt(n: number | null | undefined): string {
  return n == null ? "—" : nf0.format(n);
}

export function formatSigned(n: number | null | undefined, digits = 2): string {
  if (n == null) return "—";
  const f = new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: "exceptZero",
  });
  return f.format(n);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}`;
}
