import Link from "next/link";
import { ChevronRightIcon, CloudDownloadIcon } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { formatDate } from "@/lib/domain/numbers";
import { listPendingImports } from "@/lib/import/pending";

/** "Onay bekleyenler": otomatik çekilen ya da yarıda bırakılan içe aktarmalar. */
export async function PendingImports() {
  const { supabase, profile } = await requireProfile();
  const pending = await listPendingImports({ supabase, profileId: profile.id });
  if (!pending.length) return null;
  return (
    <section aria-labelledby="onay-bekleyen" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="onay-bekleyen" className="type-section-title text-lg">
          Onay bekleyen sonuçlar
        </h2>
        <span className="text-sm text-muted-foreground">{pending.length} sonuç</span>
      </div>
      <ul className="divide-y rounded-[10px] border-[1.5px] border-form-soft bg-card">
        {pending.map((p) => (
          <li key={p.id}>
            <Link href={`/import/${p.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-muted/50">
              <span className="w-10 shrink-0 font-mono text-sm font-bold">{p.exam_type ?? "—"}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.exam_name ?? "Adsız sınav"}</span>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {p.exam_date ? formatDate(p.exam_date) : "Tarih yok"}
                  {p.automatic ? (
                    <>
                      <span aria-hidden>·</span>
                      <CloudDownloadIcon className="size-3.5" aria-hidden /> kurum portalından
                    </>
                  ) : null}
                </span>
              </span>
              <span className="text-sm font-medium text-form-strong">Kontrol et</span>
              <ChevronRightIcon className="size-4 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Özet'in üstünde: onay bekleyen sonuç varsa tek satırlık hatırlatma. */
export async function PendingBanner() {
  const { supabase, profile } = await requireProfile();
  const pending = await listPendingImports({ supabase, profileId: profile.id });
  if (!pending.length) return null;
  const target = pending.length === 1 ? `/import/${pending[0].id}` : "/import";
  return (
    <Link
      href={target}
      className="mb-4 flex min-h-12 items-center gap-3 rounded-[10px] border-[1.5px] border-form bg-form-soft/40 px-4 py-2 text-sm"
    >
      <CloudDownloadIcon className="size-5 shrink-0 text-form-strong" aria-hidden />
      <span className="flex-1">
        <strong>{pending.length === 1 ? "1 yeni sonuç" : `${pending.length} yeni sonuç`}</strong> onay bekliyor. Kontrol edip
        kaydedin.
      </span>
      <ChevronRightIcon className="size-4" aria-hidden />
    </Link>
  );
}
