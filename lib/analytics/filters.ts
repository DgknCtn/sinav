import type { ExamFilters } from "./series";

type SP = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const isDate = (v: string | undefined) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** URL arama parametrelerinden ortak filtreleri okur (geçersiz değerler yok sayılır). */
export function parseFilters(sp: SP): ExamFilters & { q?: string; ranked?: boolean; source?: string } {
  const type = one(sp.type);
  const last = Number(one(sp.last));
  const from = one(sp.from);
  const to = one(sp.to);
  const q = one(sp.q)?.trim();
  const source = one(sp.source);
  return {
    type: type === "TYT" || type === "AYT" ? type : null,
    last: Number.isInteger(last) && last > 0 && last <= 50 ? last : null,
    from: isDate(from) ? from : null,
    to: isDate(to) ? to : null,
    q: q ? q.slice(0, 80) : undefined,
    ranked: one(sp.ranked) === "1",
    source: source === "pdf" || source === "history_table" || source === "manual" ? source : undefined,
  };
}
