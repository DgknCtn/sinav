import { normalizeName } from "./text";

export type KnownTopic = { id: string; subject_code: string; name: string; aliases: string[] };

/**
 * Eşleştirme anahtarı: küçük harf, noktalama yok, "…" yok,
 * ligatür yer tutucusu "?" olarak sabitlenir (aynı yayın aynı biçimi üretir).
 */
export function topicKey(label: string): string {
  return normalizeName(label);
}

function isTruncated(label: string) {
  return label.trim().endsWith("…");
}

/** Ligatür yer tutucusunu ("?") 1–2 harflik joker olarak ele alan karşılaştırma. */
function keyMatches(pattern: string, target: string, prefix: boolean): boolean {
  const re = new RegExp(
    "^" +
      pattern
        .split("?")
        .map((p) => p.replace(/[.*+^${}()|[\]\\]/g, "\\$&"))
        .join(".{1,2}") +
      (prefix ? "" : "$"),
    "u",
  );
  return re.test(target);
}

/**
 * PDF'deki (kesik olabilen) konu etiketini mevcut konu kataloğuyla eşleştirir.
 * Önce tam ad/alias eşleşmesi, sonra kesik etiketler için önek eşleşmesi denenir.
 * Birden fazla aday varsa en kısa ad seçilir (en genel konu).
 */
export function matchTopic(
  subjectCode: string,
  label: string,
  topics: KnownTopic[],
): KnownTopic | null {
  const key = topicKey(label);
  if (!key) return null;
  const pool = topics.filter((t) => t.subject_code === subjectCode);

  for (const t of pool) {
    const keys = [t.name, ...t.aliases].map(topicKey);
    if (keys.some((k) => k === key || keyMatches(key, k, false) || keyMatches(k, key, false))) return t;
  }

  if (isTruncated(label)) {
    const candidates = pool.filter((t) =>
      [t.name, ...t.aliases].some((n) => {
        const k = topicKey(n);
        return k.startsWith(key) || keyMatches(key, k, true);
      }),
    );
    if (candidates.length) return candidates.sort((a, b) => a.name.length - b.name.length)[0];
  }

  // Katalogdaki ad kesik, gelen etiket tam ise
  for (const t of pool) {
    if (isTruncated(t.name) && key.startsWith(topicKey(t.name))) return t;
  }
  return null;
}

/** Konu adı olarak kullanılacak görünen metin. */
export function displayTopicName(name: string): string {
  return name.replace(/\s+/g, " ").trim();
}
