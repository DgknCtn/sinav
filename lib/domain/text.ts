const TR_LOWER_MAP: Record<string, string> = { I: "ı", İ: "i" };
const TR_UPPER_MAP: Record<string, string> = { i: "İ", ı: "I" };

export function trLower(s: string): string {
  return s.replace(/[Iİ]/g, (c) => TR_LOWER_MAP[c]).toLocaleLowerCase("tr-TR");
}

export function trUpper(s: string): string {
  return s.replace(/[iı]/g, (c) => TR_UPPER_MAP[c]).toLocaleUpperCase("tr-TR");
}

/** Boşlukları sadeleştirir ve baştaki/sondaki boşlukları atar. */
export function squish(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** Mükerrer tespiti ve eşleştirme için ad normalizasyonu. */
export function normalizeName(s: string): string {
  return trLower(squish(s.replace(/\u0000/g, "?")))
    .replace(/…/g, "")
    .replace(/[^\p{L}\p{N}? ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// Ligatür çözümü
// Edesis PDF'lerinde "ti", "tı", "ft", "fı", "tt" gibi ligatürler metin
// katmanında U+0000 olarak gelir ve birbirinden ayırt edilemez.
// ---------------------------------------------------------------------------

export const LIGATURE_PLACEHOLDER = "\u0000";
const LIGATURE_CANDIDATES = ["ti", "tı", "ft", "fı", "tt", "fi", "fl", "ff", "tf"];

/** Ligatür içeren, alan sözlüğünde bilinen kelimeler (küçük harf). */
const LEXICON = new Set(
  [
    "matematik", "istatistik", "aritmetik", "kinetik", "statik", "genetik", "optik", "pratik",
    "bitişik", "birleştirme", "geliştirme", "yerleştirme", "yerleştir", "yerleştirilmesi",
    "değiştirme", "eleştiri", "ilişkilendirme", "tikel", "etik", "estetik", "politik",
    "orantı", "orantılı", "orantılar", "tıklayarak", "mantık", "mantıksal", "katı", "katılar",
    "katılarda", "artı", "atıf", "tıp", "çift", "çiftler", "paragrafta", "paragraftaki",
    "paragrafın", "paragrafı", "paragraftan", "sıfır", "hayattaki", "hayatta", "hayatt",
    "dikkat", "sanat", "sanatta", "fiil", "fiiller", "fiilimsiler", "fizik", "fiziksel",
    "felsefi", "filozof", "filozofları", "filozoflarının", "fonksiyon", "grafik", "grafikleri",
    "grafiği", "coğrafi", "coğrafya", "tarih", "tarihi", "tarihte", "tanıtım", "tutum",
    "gazetecilik", "kültürel", "hücre", "ortaklık", "bilimsel", "aktif", "pasif", "sıfat",
    "sıfatlar", "zarflar", "ifade", "ifadeler", "tiyatro", "tez", "antitez",
  ].map((w) => w.toLocaleLowerCase("tr-TR")),
);

const FRONT_VOWELS = new Set(["e", "i", "ö", "ü"]);
const BACK_VOWELS = new Set(["a", "ı", "o", "u"]);

function lastVowel(s: string): string | null {
  const lower = trLower(s);
  for (let i = lower.length - 1; i >= 0; i--) {
    if (FRONT_VOWELS.has(lower[i]) || BACK_VOWELS.has(lower[i])) return lower[i];
  }
  return null;
}

function resolveWord(word: string): string {
  if (!word.includes(LIGATURE_PLACEHOLDER)) return word;
  const parts = word.split(LIGATURE_PLACEHOLDER);
  // Tek ligatürlü kelimelerde sözlük araması (kesik "…" kelimelerde önek eşleşmesi)
  if (parts.length === 2) {
    const truncated = parts[1].endsWith("…");
    const tail = truncated ? parts[1].slice(0, -1) : parts[1];
    for (const lig of LIGATURE_CANDIDATES) {
      const candidate = trLower(parts[0] + lig + tail).replace(/[^\p{L}]/gu, "");
      if (!candidate) continue;
      const hit = truncated
        ? [...LEXICON].some((w) => w.startsWith(candidate))
        : LEXICON.has(candidate);
      if (hit) return parts[0] + applyCase(parts[0], lig) + parts[1];
    }
  }
  // Sezgisel: ünlü uyumuna göre "ti" / "tı"
  let out = parts[0];
  for (let i = 1; i < parts.length; i++) {
    const v = lastVowel(out);
    const lig = v && BACK_VOWELS.has(v) ? "tı" : "ti";
    out += applyCase(out, lig) + parts[i];
  }
  return out;
}

function applyCase(prefix: string, lig: string): string {
  const letters = prefix.replace(/[^\p{L}]/gu, "");
  const isUpper = letters.length > 1 && letters === trUpper(letters);
  return isUpper ? trUpper(lig) : lig;
}

/** PDF metnindeki ligatür yer tutucularını en olası harflerle değiştirir. */
export function resolveLigatures(text: string): string {
  if (!text.includes(LIGATURE_PLACEHOLDER)) return text;
  return text
    .split(/(\s+)/)
    .map((w) => resolveWord(w))
    .join("");
}

/**
 * Türkçe tamlayan eki (ilgi hâli): "Ece" → "Ece'nin", "Ahmet" → "Ahmet'in",
 * "Duru" → "Duru'nun", "Gül" → "Gül'ün". Son ünlüye göre büyük ünlü uyumu uygulanır.
 */
export function genitive(name: string): string {
  const word = name.trim();
  if (!word) return word;
  const lower = word.toLocaleLowerCase("tr");
  const vowels = [...lower].filter((c) => "aeıioöuü".includes(c));
  const last = vowels.at(-1) ?? "e";
  const suffixVowel = "aı".includes(last) ? "ı" : "ei".includes(last) ? "i" : "ou".includes(last) ? "u" : "ü";
  const endsWithVowel = "aeıioöuü".includes(lower.at(-1)!);
  return `${word}'${endsWithVowel ? "n" : ""}${suffixVowel}n`;
}
