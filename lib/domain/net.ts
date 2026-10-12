import { round2 } from "./numbers";

/** ÖSYM kuralı: 4 yanlış 1 doğruyu götürür. Edesis örnek raporuyla doğrulandı. */
export const NET_FORMULA_VERSION = "osym-4y1d-v1";

export function computeNet(correct: number | null, incorrect: number | null): number | null {
  if (correct == null || incorrect == null) return null;
  return round2(correct - incorrect / 4);
}

export const NET_TOLERANCE = 0.01;

export function netsMatch(a: number | null, b: number | null): boolean {
  if (a == null || b == null) return true;
  return Math.abs(a - b) <= NET_TOLERANCE;
}
