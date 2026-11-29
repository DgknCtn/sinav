/**
 * "SİL" onayı: Türkçe klavyesi olmayan cihazlarda ve otomatik düzeltmede
 * "SIL", "sil" veya "Sil" yazılabildiği için büyük/küçük harf ve İ/I farkı gözetilmez.
 */
export function isDeleteConfirmation(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const v = value.trim().toLocaleUpperCase("tr").replace(/İ/g, "I");
  return v === "SIL";
}
