/** PostgREST tek yanıtta en fazla `max_rows` (1000) satır döndürür; fazlası sessizce kesilir. */
export const PAGE_SIZE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/**
 * Tüm satırları sayfa sayfa okur. `page` her çağrıda yeni bir sorgu kurmalı ve
 * kararlı bir sıralama (ör. `.order("id")`) içermelidir; aksi halde sayfalar kayabilir.
 */
export async function fetchAllRows<T>(page: (from: number, to: number) => Page<T>, pageSize = PAGE_SIZE): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) throw error;
    const chunk = data ?? [];
    rows.push(...chunk);
    if (chunk.length < pageSize) return rows;
  }
}
